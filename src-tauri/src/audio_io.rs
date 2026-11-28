use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use cpal::{FromSample, Sample, SampleFormat, SizedSample};
use serde::{Deserialize, Serialize};
use std::collections::VecDeque;
use std::sync::{Arc, Mutex};
use std::time::Instant;

use crate::denoise::Denoiser;
use crate::dsp::{DspConfig, DspProcessor, TelemetryData};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AudioDeviceInfo {
    pub id: String,
    pub name: String,
    pub is_default: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DeviceListResponse {
    pub inputs: Vec<AudioDeviceInfo>,
    pub outputs: Vec<AudioDeviceInfo>,
}

pub fn enumerate_devices() -> DeviceListResponse {
    let host = cpal::default_host();
    let default_in = host
        .default_input_device()
        .and_then(|d| d.name().ok())
        .unwrap_or_default();
    let default_out = host
        .default_output_device()
        .and_then(|d| d.name().ok())
        .unwrap_or_default();

    let inputs = host
        .input_devices()
        .map(|devs| {
            devs.enumerate()
                .filter_map(|(idx, dev)| {
                    dev.name().ok().map(|name| AudioDeviceInfo {
                        id: format!("in-{idx}-{name}"),
                        is_default: name == default_in,
                        name,
                    })
                })
                .collect()
        })
        .unwrap_or_default();

    let outputs = host
        .output_devices()
        .map(|devs| {
            devs.enumerate()
                .filter_map(|(idx, dev)| {
                    dev.name().ok().map(|name| AudioDeviceInfo {
                        id: format!("out-{idx}-{name}"),
                        is_default: name == default_out,
                        name,
                    })
                })
                .collect()
        })
        .unwrap_or_default();

    DeviceListResponse { inputs, outputs }
}

pub struct ActiveStreams {
    _in_stream: cpal::Stream,
    _out_stream: cpal::Stream,
}

// cpal::Stream, Windows'ta !Send işaretlidir; akışlar yalnızca Mutex içinde tutulur
// ve hiçbir zaman başka bir thread'den çağrılmaz (sadece drop edilir).
unsafe impl Send for ActiveStreams {}

type Ring = Arc<Mutex<VecDeque<f32>>>;

/// Kuyruk 120 ms'den uzarsa en eski örnekleri atar (tık sesi yerine gecikmeyi sınırlar).
fn trim_ring(q: &mut VecDeque<f32>, rate: f32) {
    let max_len = (rate * 0.12) as usize;
    let keep = (rate * 0.04) as usize;
    if q.len() > max_len {
        let drop_n = q.len() - keep;
        q.drain(..drop_n);
    }
}

fn find_device(
    devices: impl Iterator<Item = cpal::Device>,
    prefix: &str,
    wanted: &str,
) -> Option<cpal::Device> {
    devices.enumerate().find_map(|(idx, dev)| {
        let name = dev.name().ok()?;
        (format!("{prefix}-{idx}-{name}") == wanted).then_some(dev)
    })
}

#[allow(clippy::too_many_arguments)]
fn build_input<T>(
    device: &cpal::Device,
    cfg: &cpal::StreamConfig,
    ring: Ring,
    config: Arc<Mutex<DspConfig>>,
    telemetry: Arc<Mutex<TelemetryData>>,
) -> Result<cpal::Stream, String>
where
    T: SizedSample,
    f32: FromSample<T>,
{
    let rate = cfg.sample_rate.0 as f32;
    let channels = cfg.channels as usize;
    let mut processor = DspProcessor::new(rate);
    let mut mono: Vec<f32> = Vec::with_capacity(4096);

    device
        .build_input_stream(
            cfg,
            move |data: &[T], _: &cpal::InputCallbackInfo| {
                let started = Instant::now();
                mono.clear();
                mono.extend(data.chunks(channels.max(1)).map(|frame| {
                    frame.iter().map(|&x| f32::from_sample(x)).sum::<f32>()
                        / frame.len().max(1) as f32
                }));
                if mono.is_empty() {
                    return;
                }

                let tel = match config.lock() {
                    Ok(cfg_guard) => {
                        processor.sync_filters(&cfg_guard);
                        let extra = if cfg_guard.noise.enabled && !cfg_guard.master_bypass { Denoiser::LATENCY_MS } else { 0.0 };
                        Some((processor.process_buffer(&mut mono, &cfg_guard), extra))
                    }
                    Err(_) => None,
                };

                let queued = match ring.lock() {
                    Ok(mut q) => {
                        q.extend(mono.iter().copied());
                        trim_ring(&mut q, rate);
                        q.len()
                    }
                    Err(_) => 0,
                };

                if let Some((mut tel, extra_ms)) = tel {
                    let buf_ms = mono.len() as f32 / rate * 1000.0;
                    tel.cpu_load_percent =
                        (started.elapsed().as_secs_f32() * 1000.0 / buf_ms.max(0.01) * 100.0)
                            .clamp(0.0, 100.0);
                    tel.latency_ms = buf_ms + queued as f32 / rate * 1000.0 + extra_ms;
                    if let Ok(mut g) = telemetry.lock() {
                        *g = tel;
                    }
                }
            },
            |err| eprintln!("WessAudio DSP giriş akışı hatası: {err}"),
            None,
        )
        .map_err(|e| format!("Mikrofon akışı açılamadı: {e}"))
}

fn build_output<T>(
    device: &cpal::Device,
    cfg: &cpal::StreamConfig,
    ring: Ring,
    in_rate: f32,
) -> Result<cpal::Stream, String>
where
    T: SizedSample + FromSample<f32>,
{
    let channels = cfg.channels as usize;
    // Giriş ve çıkış örnekleme hızı farklıysa doğrusal interpolasyonla dönüştürür.
    let step = in_rate / cfg.sample_rate.0 as f32;
    let prime = (in_rate * 0.010) as usize; // 10 ms: küçük zamanlama farklarında çıtırtı olmasın
    let mut primed = false;
    let mut frac = 0.0_f32;
    let mut prev = 0.0_f32;

    device
        .build_output_stream(
            cfg,
            move |data: &mut [T], _: &cpal::OutputCallbackInfo| {
                let mut q = match ring.lock() {
                    Ok(q) => q,
                    Err(_) => {
                        for d in data.iter_mut() {
                            *d = T::from_sample(0.0);
                        }
                        return;
                    }
                };
                if !primed && q.len() >= prime {
                    primed = true;
                }
                for frame in data.chunks_mut(channels.max(1)) {
                    let sample = if primed && !q.is_empty() {
                        let next = q.front().copied().unwrap_or(prev);
                        let v = prev + (next - prev) * frac;
                        frac += step;
                        while frac >= 1.0 {
                            frac -= 1.0;
                            prev = q.pop_front().unwrap_or(prev);
                        }
                        v
                    } else {
                        // Veri bitti: sessizliğe geç ve yeniden dolmasını bekle
                        primed = false;
                        prev = 0.0;
                        frac = 0.0;
                        0.0
                    };
                    let out = T::from_sample(sample);
                    for ch in frame.iter_mut() {
                        *ch = out;
                    }
                }
            },
            |err| eprintln!("WessAudio DSP çıkış akışı hatası: {err}"),
            None,
        )
        .map_err(|e| format!("Çıkış akışı açılamadı: {e}"))
}

pub fn start_duplex_engine(
    input_id: &str,
    output_id: &str,
    config: Arc<Mutex<DspConfig>>,
    telemetry: Arc<Mutex<TelemetryData>>,
) -> Result<ActiveStreams, String> {
    let host = cpal::default_host();

    let in_device = host
        .input_devices()
        .ok()
        .and_then(|d| find_device(d, "in", input_id))
        .or_else(|| host.default_input_device())
        .ok_or_else(|| "Giriş mikrofonu bulunamadı. Windows Ayarlar > Gizlilik > Mikrofon iznini kontrol et.".to_string())?;

    let out_device = host
        .output_devices()
        .ok()
        .and_then(|d| find_device(d, "out", output_id))
        .or_else(|| host.default_output_device())
        .ok_or_else(|| "Çıkış ses aygıtı bulunamadı".to_string())?;

    let in_cfg = in_device
        .default_input_config()
        .map_err(|e| format!("Mikrofon ayarı okunamadı: {e}"))?;
    let out_cfg = out_device
        .default_output_config()
        .map_err(|e| format!("Çıkış ayarı okunamadı: {e}"))?;

    let in_rate = in_cfg.sample_rate().0 as f32;
    let ring: Ring = Arc::new(Mutex::new(VecDeque::with_capacity(48000)));

    let in_fmt = in_cfg.sample_format();
    let in_stream_cfg: cpal::StreamConfig = in_cfg.into();
    let in_stream = match in_fmt {
        SampleFormat::F32 => build_input::<f32>(&in_device, &in_stream_cfg, ring.clone(), config, telemetry),
        SampleFormat::I16 => build_input::<i16>(&in_device, &in_stream_cfg, ring.clone(), config, telemetry),
        SampleFormat::U16 => build_input::<u16>(&in_device, &in_stream_cfg, ring.clone(), config, telemetry),
        SampleFormat::I32 => build_input::<i32>(&in_device, &in_stream_cfg, ring.clone(), config, telemetry),
        other => Err(format!("Desteklenmeyen mikrofon formatı: {other:?}")),
    }?;

    let out_fmt = out_cfg.sample_format();
    let out_stream_cfg: cpal::StreamConfig = out_cfg.into();
    let out_stream = match out_fmt {
        SampleFormat::F32 => build_output::<f32>(&out_device, &out_stream_cfg, ring, in_rate),
        SampleFormat::I16 => build_output::<i16>(&out_device, &out_stream_cfg, ring, in_rate),
        SampleFormat::U16 => build_output::<u16>(&out_device, &out_stream_cfg, ring, in_rate),
        SampleFormat::I32 => build_output::<i32>(&out_device, &out_stream_cfg, ring, in_rate),
        other => Err(format!("Desteklenmeyen çıkış formatı: {other:?}")),
    }?;

    out_stream.play().map_err(|e| e.to_string())?;
    in_stream.play().map_err(|e| e.to_string())?;

    Ok(ActiveStreams {
        _in_stream: in_stream,
        _out_stream: out_stream,
    })
}

// ───────────────────────── Kulaklık (SoundHub) motoru ─────────────────────────
// Sistem sesini (Windows loopback) yakalar, stereo EQ/limiter'dan geçirir, seçilen
// kulaklığa gönderir. Stereo görüntü korunur (L/R ayrı işlenir).

fn trim_ring_stereo(q: &mut VecDeque<f32>, rate: f32) {
    let max_len = (rate * 0.20) as usize * 2;
    let keep = (rate * 0.06) as usize * 2;
    if q.len() > max_len {
        let mut drop_n = q.len() - keep;
        drop_n -= drop_n % 2; // L/R çiftini bozma
        q.drain(..drop_n);
    }
}

fn build_stereo_input<T>(
    device: &cpal::Device,
    cfg: &cpal::StreamConfig,
    ring: Ring,
    config: Arc<Mutex<DspConfig>>,
    telemetry: Arc<Mutex<TelemetryData>>,
) -> Result<cpal::Stream, String>
where
    T: SizedSample,
    f32: FromSample<T>,
{
    let rate = cfg.sample_rate.0 as f32;
    let channels = (cfg.channels as usize).max(1);
    let mut pl = DspProcessor::new(rate);
    let mut pr = DspProcessor::new(rate);
    let mut left: Vec<f32> = Vec::with_capacity(4096);
    let mut right: Vec<f32> = Vec::with_capacity(4096);

    device
        .build_input_stream(
            cfg,
            move |data: &[T], _: &cpal::InputCallbackInfo| {
                let started = Instant::now();
                left.clear();
                right.clear();
                for frame in data.chunks(channels) {
                    let l = f32::from_sample(frame[0]);
                    let r = if channels > 1 { f32::from_sample(frame[1]) } else { l };
                    left.push(l);
                    right.push(r);
                }
                if left.is_empty() {
                    return;
                }
                let tel = match config.lock() {
                    Ok(c) => {
                        pl.sync_filters(&c);
                        pr.sync_filters(&c);
                        let t = pl.process_buffer(&mut left, &c);
                        pr.process_buffer(&mut right, &c);
                        Some(t)
                    }
                    Err(_) => None,
                };
                let queued = match ring.lock() {
                    Ok(mut q) => {
                        for (l, r) in left.iter().zip(right.iter()) {
                            q.push_back(*l);
                            q.push_back(*r);
                        }
                        trim_ring_stereo(&mut q, rate);
                        q.len() / 2
                    }
                    Err(_) => 0,
                };
                if let Some(mut t) = tel {
                    let buf_ms = left.len() as f32 / rate * 1000.0;
                    t.cpu_load_percent = (started.elapsed().as_secs_f32() * 1000.0
                        / buf_ms.max(0.01)
                        * 100.0)
                        .clamp(0.0, 100.0);
                    t.latency_ms = buf_ms + queued as f32 / rate * 1000.0;
                    if let Ok(mut g) = telemetry.lock() {
                        *g = t;
                    }
                }
            },
            |err| eprintln!("WessAudio kulaklık giriş akışı hatası: {err}"),
            None,
        )
        .map_err(|e| format!("Sistem sesi yakalanamadı: {e}"))
}

fn build_stereo_output<T>(
    device: &cpal::Device,
    cfg: &cpal::StreamConfig,
    ring: Ring,
    in_rate: f32,
) -> Result<cpal::Stream, String>
where
    T: SizedSample + FromSample<f32>,
{
    let channels = (cfg.channels as usize).max(1);
    let step = in_rate / cfg.sample_rate.0 as f32;
    let prime = (in_rate * 0.030) as usize * 2; // 30 ms ön doldurma (loopback paketleri düzensiz gelir)
    let mut primed = false;
    let mut frac = 0.0_f32;
    let (mut prev_l, mut prev_r) = (0.0_f32, 0.0_f32);

    device
        .build_output_stream(
            cfg,
            move |data: &mut [T], _: &cpal::OutputCallbackInfo| {
                let mut q = match ring.lock() {
                    Ok(q) => q,
                    Err(_) => {
                        for d in data.iter_mut() {
                            *d = T::from_sample(0.0);
                        }
                        return;
                    }
                };
                if !primed && q.len() >= prime {
                    primed = true;
                }
                for frame in data.chunks_mut(channels) {
                    let (l, r) = if primed && q.len() >= 2 {
                        let next_l = q.front().copied().unwrap_or(prev_l);
                        let next_r = q.get(1).copied().unwrap_or(prev_r);
                        let l = prev_l + (next_l - prev_l) * frac;
                        let r = prev_r + (next_r - prev_r) * frac;
                        frac += step;
                        while frac >= 1.0 {
                            frac -= 1.0;
                            if q.len() >= 2 {
                                prev_l = q.pop_front().unwrap_or(prev_l);
                                prev_r = q.pop_front().unwrap_or(prev_r);
                            }
                        }
                        (l, r)
                    } else {
                        // Sistemde ses çalmıyorken loopback veri üretmez: sessizlik ver, yeniden dolmayı bekle
                        primed = false;
                        prev_l = 0.0;
                        prev_r = 0.0;
                        frac = 0.0;
                        (0.0, 0.0)
                    };
                    if channels == 1 {
                        frame[0] = T::from_sample((l + r) * 0.5);
                    } else {
                        frame[0] = T::from_sample(l);
                        frame[1] = T::from_sample(r);
                        for extra in frame.iter_mut().skip(2) {
                            *extra = T::from_sample(0.0);
                        }
                    }
                }
            },
            |err| eprintln!("WessAudio kulaklık çıkış akışı hatası: {err}"),
            None,
        )
        .map_err(|e| format!("Kulaklığa ses verilemedi: {e}"))
}

pub fn start_stereo_engine(
    source_id: &str,
    target_id: &str,
    config: Arc<Mutex<DspConfig>>,
    telemetry: Arc<Mutex<TelemetryData>>,
) -> Result<ActiveStreams, String> {
    let host = cpal::default_host();

    // Kulaklık (hedef)
    let dst = host
        .output_devices()
        .ok()
        .and_then(|d| find_device(d, "out", target_id))
        .ok_or_else(|| "Kulaklık bulunamadı. Bağlı olduğundan emin ol ve Yenile'ye bas.".to_string())?;
    let dst_name = dst.name().unwrap_or_default();

    // Kaynak: "auto" = Windows'un şu anki varsayılan çıkış cihazı.
    // Çıkış cihazından giriş akışı açmak, Windows'ta o cihazın sesini yakalar (loopback).
    let src = if source_id == "auto" || source_id.is_empty() {
        host.default_output_device()
    } else {
        host.output_devices()
            .ok()
            .and_then(|d| find_device(d, "out", source_id))
            .or_else(|| host.input_devices().ok().and_then(|d| find_device(d, "in", source_id)))
            .or_else(|| host.default_output_device())
    }
    .ok_or_else(|| "Kaynak ses cihazı bulunamadı".to_string())?;
    let src_name = src.name().unwrap_or_default();

    if src_name == dst_name {
        return Err(format!(
            "\"{dst_name}\" şu an hem kaynak hem kulaklık: ses kendine dönerdi (yankı). \
             Çözüm: Windows Ses ayarlarında varsayılan çıkışı hoparlör/monitör yap (ve onu sessize al), \
             uygulama sesi oradan alıp kulaklığa verir. Ya da kaynak olarak bir sanal kablo seç."
        ));
    }

    let in_cfg = src
        .default_input_config()
        .map_err(|e| format!("\"{src_name}\" sesi yakalanamadı (bu cihaz sistem sesi yakalamayı desteklemiyor olabilir): {e}"))?;
    let out_cfg = dst
        .default_output_config()
        .map_err(|e| format!("Kulaklık ayarı okunamadı: {e}"))?;

    let in_rate = in_cfg.sample_rate().0 as f32;
    let ring: Ring = Arc::new(Mutex::new(VecDeque::with_capacity(96000)));

    let in_fmt = in_cfg.sample_format();
    let in_c: cpal::StreamConfig = in_cfg.into();
    let in_stream = match in_fmt {
        SampleFormat::F32 => build_stereo_input::<f32>(&src, &in_c, ring.clone(), config, telemetry),
        SampleFormat::I16 => build_stereo_input::<i16>(&src, &in_c, ring.clone(), config, telemetry),
        SampleFormat::U16 => build_stereo_input::<u16>(&src, &in_c, ring.clone(), config, telemetry),
        SampleFormat::I32 => build_stereo_input::<i32>(&src, &in_c, ring.clone(), config, telemetry),
        other => Err(format!("Desteklenmeyen kaynak formatı: {other:?}")),
    }?;

    let out_fmt = out_cfg.sample_format();
    let out_c: cpal::StreamConfig = out_cfg.into();
    let out_stream = match out_fmt {
        SampleFormat::F32 => build_stereo_output::<f32>(&dst, &out_c, ring, in_rate),
        SampleFormat::I16 => build_stereo_output::<i16>(&dst, &out_c, ring, in_rate),
        SampleFormat::U16 => build_stereo_output::<u16>(&dst, &out_c, ring, in_rate),
        SampleFormat::I32 => build_stereo_output::<i32>(&dst, &out_c, ring, in_rate),
        other => Err(format!("Desteklenmeyen kulaklık formatı: {other:?}")),
    }?;

    out_stream.play().map_err(|e| e.to_string())?;
    in_stream.play().map_err(|e| e.to_string())?;
    Ok(ActiveStreams {
        _in_stream: in_stream,
        _out_stream: out_stream,
    })
}
