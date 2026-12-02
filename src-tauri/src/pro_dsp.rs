//! Boveya Audio Pro'ya özel ses modülleri: çok bantlı kompresör, sıcaklık (saturation) ve oda efekti.
//! Bu modüller yalnızca `pro` özelliği ile derlenen uygulamada çalıştırılır.

use crate::dsp::BiquadFilter;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BandComp {
    pub threshold_db: f32,
    pub ratio: f32,
    pub gain_db: f32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MultibandConfig {
    pub enabled: bool,
    pub low_hz: f32,
    pub high_hz: f32,
    pub attack_ms: f32,
    pub release_ms: f32,
    pub low: BandComp,
    pub mid: BandComp,
    pub high: BandComp,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WarmthConfig {
    pub enabled: bool,
    /// 0..1 doyma miktarı
    pub drive: f32,
    /// 0..1 işlenmiş sesin karışım oranı
    pub mix: f32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ReverbConfig {
    pub enabled: bool,
    /// 0..1 oda büyüklüğü
    pub room: f32,
    /// 0..1 yüksek frekans sönümü
    pub damping: f32,
    /// 0..1 efekt seviyesi
    pub mix: f32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProConfig {
    pub multiband: MultibandConfig,
    pub warmth: WarmthConfig,
    pub reverb: ReverbConfig,
}

impl Default for ProConfig {
    fn default() -> Self {
        let band = |thr: f32| BandComp { threshold_db: thr, ratio: 2.5, gain_db: 0.0 };
        Self {
            multiband: MultibandConfig {
                enabled: false,
                low_hz: 250.0,
                high_hz: 3500.0,
                attack_ms: 8.0,
                release_ms: 120.0,
                low: band(-26.0),
                mid: band(-28.0),
                high: band(-32.0),
            },
            warmth: WarmthConfig { enabled: false, drive: 0.35, mix: 0.5 },
            reverb: ReverbConfig { enabled: false, room: 0.35, damping: 0.5, mix: 0.12 },
        }
    }
}

#[inline]
fn db_to_lin(db: f32) -> f32 {
    10.0_f32.powf(db / 20.0)
}

#[inline]
fn lin_to_db(lin: f32) -> f32 {
    20.0 * lin.max(1e-9).log10()
}

/// Linkwitz-Riley 4. derece (iki kademeli Butterworth) süzgeç
#[derive(Clone, Default)]
struct Lr4 {
    a: BiquadFilter,
    b: BiquadFilter,
}

impl Lr4 {
    fn lowpass(sr: f32, f: f32) -> Self {
        let mut s = Self::default();
        s.a.set_lowpass(sr, f, 0.7071);
        s.b.set_lowpass(sr, f, 0.7071);
        s
    }
    fn highpass(sr: f32, f: f32) -> Self {
        let mut s = Self::default();
        s.a.set_highpass(sr, f, 0.7071);
        s.b.set_highpass(sr, f, 0.7071);
        s
    }
    #[inline]
    fn process(&mut self, x: f32) -> f32 {
        self.b.process(self.a.process(x))
    }
}

struct Comb {
    buf: Vec<f32>,
    idx: usize,
    store: f32,
}

struct Allpass {
    buf: Vec<f32>,
    idx: usize,
}

pub struct ProDsp {
    sr: f32,
    xo_low: (f32, f32),
    lp1: Lr4,
    hp1: Lr4,
    lp2: Lr4,
    hp2: Lr4,
    ap_lp2: Lr4,
    ap_hp2: Lr4,
    env: [f32; 3],
    att: f32,
    rel: f32,
    fb: f32,
    damp: f32,
    combs: Vec<Comb>,
    allpasses: Vec<Allpass>,
}

impl ProDsp {
    pub fn new(sr: f32) -> Self {
        let scale = sr / 44100.0;
        let comb_len = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617];
        let ap_len = [556, 441, 341, 225];
        let combs = comb_len
            .iter()
            .map(|&n| Comb { buf: vec![0.0; ((n as f32 * scale) as usize).max(8)], idx: 0, store: 0.0 })
            .collect();
        let allpasses = ap_len
            .iter()
            .map(|&n| Allpass { buf: vec![0.0; ((n as f32 * scale) as usize).max(8)], idx: 0 })
            .collect();
        let mut p = Self {
            sr,
            xo_low: (0.0, 0.0),
            lp1: Lr4::default(),
            hp1: Lr4::default(),
            lp2: Lr4::default(),
            hp2: Lr4::default(),
            ap_lp2: Lr4::default(),
            ap_hp2: Lr4::default(),
            env: [0.0; 3],
            att: 0.0,
            rel: 0.0,
            fb: 0.0,
            damp: 0.0,
            combs,
            allpasses,
        };
        p.set_crossovers(250.0, 3500.0);
        p
    }

    fn set_crossovers(&mut self, low: f32, high: f32) {
        let low = low.clamp(80.0, 1500.0);
        let high = high.clamp(low * 2.0, self.sr * 0.4);
        self.xo_low = (low, high);
        // Süzgeç durumları korunur; yalnızca katsayılar yenilenir
        let fresh = |lp: &mut Lr4, f: f32, sr: f32, is_low: bool| {
            let n = if is_low { Lr4::lowpass(sr, f) } else { Lr4::highpass(sr, f) };
            lp.a.copy_coeffs(&n.a);
            lp.b.copy_coeffs(&n.b);
        };
        fresh(&mut self.lp1, low, self.sr, true);
        fresh(&mut self.hp1, low, self.sr, false);
        fresh(&mut self.lp2, high, self.sr, true);
        fresh(&mut self.hp2, high, self.sr, false);
        fresh(&mut self.ap_lp2, high, self.sr, true);
        fresh(&mut self.ap_hp2, high, self.sr, false);
    }

    /// Her ses bloğunun başında bir kez çağrılır: zaman sabitleri ve katsayılar burada hesaplanır
    pub fn prepare(&mut self, cfg: &ProConfig) {
        let m = &cfg.multiband;
        if m.enabled && (m.low_hz, m.high_hz) != self.xo_low {
            self.set_crossovers(m.low_hz, m.high_hz);
        }
        self.att = (-1.0 / (m.attack_ms.max(0.5) * 0.001 * self.sr)).exp();
        self.rel = (-1.0 / (m.release_ms.max(5.0) * 0.001 * self.sr)).exp();
        self.fb = 0.7 + 0.28 * cfg.reverb.room.clamp(0.0, 1.0);
        self.damp = 0.05 + 0.6 * cfg.reverb.damping.clamp(0.0, 1.0);
    }

    /// Çok bantlı kompresör ve sıcaklık (kompresörden sonra çalışır)
    #[inline]
    pub fn tone_sample(&mut self, x: f32, cfg: &ProConfig) -> f32 {
        let mut x = x;
        if cfg.multiband.enabled {
            x = self.multiband(x, &cfg.multiband);
        }
        if cfg.warmth.enabled {
            x = warmth(x, &cfg.warmth);
        }
        x
    }

    /// Oda efekti (çıkış kazancından sonra, limiter'dan önce çalışır)
    #[inline]
    pub fn space_sample(&mut self, x: f32, cfg: &ProConfig) -> f32 {
        if cfg.reverb.enabled {
            self.reverb(x, &cfg.reverb)
        } else {
            x
        }
    }

    /// Tüm blok üzerinde çalıştırır (testler için)
    #[cfg(test)]
    pub fn process(&mut self, buffer: &mut [f32], cfg: &ProConfig) {
        self.prepare(cfg);
        for x in buffer.iter_mut() {
            let y = self.tone_sample(*x, cfg);
            *x = self.space_sample(y, cfg);
        }
    }

    fn multiband(&mut self, x: f32, cfg: &MultibandConfig) -> f32 {
        let bands = [&cfg.low, &cfg.mid, &cfg.high];
        let low = self.lp1.process(x);
        let rest = self.hp1.process(x);
        let mid = self.lp2.process(rest);
        let high = self.hp2.process(rest);
        // Alt banda üst ayırma noktasının faz dönüşü uygulanır; toplam genlik düz kalır
        let low = self.ap_lp2.process(low) + self.ap_hp2.process(low);
        let sig = [low, mid, high];
        let mut sum = 0.0;
        for i in 0..3 {
            let lvl = sig[i].abs();
            let c = if lvl > self.env[i] { self.att } else { self.rel };
            self.env[i] = c * self.env[i] + (1.0 - c) * lvl;
            let over = lin_to_db(self.env[i]) - bands[i].threshold_db;
            let gr = if over > 0.0 { over * (1.0 - 1.0 / bands[i].ratio.max(1.0)) } else { 0.0 };
            sum += sig[i] * db_to_lin(bands[i].gain_db - gr);
        }
        sum
    }

    fn reverb(&mut self, x: f32, cfg: &ReverbConfig) -> f32 {
        let mix = cfg.mix.clamp(0.0, 1.0);
        let input = x * 0.015;
        let mut wet = 0.0;
        for c in self.combs.iter_mut() {
            let out = c.buf[c.idx];
            c.store = out * (1.0 - self.damp) + c.store * self.damp;
            c.buf[c.idx] = input + c.store * self.fb;
            c.idx = (c.idx + 1) % c.buf.len();
            wet += out;
        }
        for a in self.allpasses.iter_mut() {
            let buf_out = a.buf[a.idx];
            let out = -wet + buf_out;
            a.buf[a.idx] = wet + buf_out * 0.5;
            a.idx = (a.idx + 1) % a.buf.len();
            wet = out;
        }
        let wet = if wet.is_finite() { wet * 3.0 } else { 0.0 };
        x * (1.0 - mix * 0.5) + wet * mix
    }
}

#[inline]
fn warmth(x: f32, cfg: &WarmthConfig) -> f32 {
    let pre = 1.0 + 3.0 * cfg.drive.clamp(0.0, 1.0);
    let mix = cfg.mix.clamp(0.0, 1.0);
    x * (1.0 - mix) + (x * pre).tanh() / pre * mix
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::f32::consts::PI;

    const SR: f32 = 48000.0;

    fn sine(freq: f32, amp: f32, n: usize) -> Vec<f32> {
        (0..n).map(|i| amp * (2.0 * PI * freq * i as f32 / SR).sin()).collect()
    }

    fn rms(v: &[f32]) -> f32 {
        (v.iter().map(|x| x * x).sum::<f32>() / v.len() as f32).sqrt()
    }

    fn mb_cfg() -> ProConfig {
        let mut c = ProConfig::default();
        c.multiband.enabled = true;
        for b in [&mut c.multiband.low, &mut c.multiband.mid, &mut c.multiband.high] {
            b.threshold_db = 0.0;
            b.ratio = 1.0;
            b.gain_db = 0.0;
        }
        c
    }

    #[test]
    fn multiband_is_flat_when_not_compressing() {
        let cfg = mb_cfg();
        for f in [60.0, 150.0, 250.0, 800.0, 3500.0, 6000.0, 10000.0] {
            let mut p = ProDsp::new(SR);
            let mut x = sine(f, 0.2, 48000);
            p.process(&mut x, &cfg);
            let db = 20.0 * (rms(&x[24000..]) / rms(&sine(f, 0.2, 24000))).log10();
            assert!(db.abs() < 0.8, "{f} Hz: {db} dB sapma");
        }
    }

    #[test]
    fn multiband_compresses_only_the_loud_band() {
        let mut cfg = mb_cfg();
        cfg.multiband.low.threshold_db = -40.0;
        cfg.multiband.low.ratio = 8.0;
        let mut p = ProDsp::new(SR);
        let mut low = sine(100.0, 0.3, 48000);
        p.process(&mut low, &cfg);
        let low_db = 20.0 * (rms(&low[24000..]) / rms(&sine(100.0, 0.3, 24000))).log10();
        assert!(low_db < -6.0, "alt bant kısılmadı: {low_db} dB");

        let mut p = ProDsp::new(SR);
        let mut mid = sine(1000.0, 0.3, 48000);
        p.process(&mut mid, &cfg);
        let mid_db = 20.0 * (rms(&mid[24000..]) / rms(&sine(1000.0, 0.3, 24000))).log10();
        assert!(mid_db.abs() < 0.8, "orta bant etkilendi: {mid_db} dB");
    }

    #[test]
    fn reverb_has_decaying_tail() {
        let mut cfg = ProConfig::default();
        cfg.reverb.enabled = true;
        cfg.reverb.mix = 0.5;
        let mut p = ProDsp::new(SR);
        let mut x = vec![0.0; 48000];
        x[0] = 1.0;
        p.process(&mut x, &cfg);
        assert!(x.iter().all(|v| v.is_finite()));
        let early = rms(&x[2000..6000]);
        let late = rms(&x[40000..44000]);
        assert!(early > 1e-5, "kuyruk yok");
        assert!(late < early, "kuyruk sönmüyor");
    }

    #[test]
    fn warmth_mix_zero_is_identity_and_bounded() {
        let mut cfg = ProConfig::default();
        cfg.warmth.enabled = true;
        cfg.warmth.mix = 0.0;
        let mut p = ProDsp::new(SR);
        let src = sine(440.0, 0.5, 4800);
        let mut x = src.clone();
        p.process(&mut x, &cfg);
        assert_eq!(x, src);

        cfg.warmth.mix = 1.0;
        cfg.warmth.drive = 1.0;
        let mut x = sine(440.0, 1.0, 4800);
        p.process(&mut x, &cfg);
        assert!(x.iter().all(|v| v.abs() <= 1.0 && v.is_finite()));
    }

    #[cfg(feature = "pro")]
    #[test]
    fn full_chain_with_pro_modules_stays_under_ceiling() {
        let mut cfg = crate::dsp::DspConfig::default();
        cfg.pro.multiband.enabled = true;
        cfg.pro.warmth.enabled = true;
        cfg.pro.reverb.enabled = true;
        cfg.pro.reverb.mix = 0.4;
        let ceiling = 10.0_f32.powf(cfg.limiter.ceiling_db / 20.0);
        let mut p = crate::dsp::DspProcessor::new(SR);
        for _ in 0..200 {
            let mut x = sine(300.0, 0.8, 480);
            p.process_buffer(&mut x, &cfg);
            assert!(x.iter().all(|v| v.is_finite() && v.abs() <= ceiling + 1e-4));
        }
    }
}
