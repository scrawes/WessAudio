mod denoise;
mod audio_io;
mod dsp;

use audio_io::{
    enumerate_devices, start_duplex_engine, start_stereo_engine, ActiveStreams, DeviceListResponse,
};
use dsp::{DspConfig, TelemetryData};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    LogicalSize, Manager, PhysicalPosition, State, WebviewUrl, WebviewWindowBuilder, WindowEvent,
};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DspPreset {
    pub id: String,
    pub name: String,
    pub tag: String,
    pub description: String,
    pub config: DspConfig,
}

struct AppState {
    config: Arc<Mutex<DspConfig>>,
    telemetry: Arc<Mutex<TelemetryData>>,
    streams: Mutex<Option<ActiveStreams>>,
    hp_config: Arc<Mutex<DspConfig>>,
    hp_telemetry: Arc<Mutex<TelemetryData>>,
    hp_streams: Mutex<Option<ActiveStreams>>,
    overlay: Mutex<(String, String, bool)>, // (stil, köşe, cpu göstergesi)
    usage: Arc<Mutex<(f32, f32)>>, // (cpu %, bellek MB) tüm uygulama süreçleri
}

const CPU_PILL_W: f64 = 66.0;
const PILL_GAP: f64 = 6.0;

fn overlay_size(style: &str, cpu: bool) -> (f64, f64) {
    let (w, h) = match style {
        "dot" => (22.0, 22.0),
        "meter" => (92.0, 22.0),
        "full" => (150.0, 26.0),
        _ => (104.0, 24.0), // "pill"
    };
    (if cpu { w + PILL_GAP + CPU_PILL_W } else { w }, h)
}

fn place_overlay(w: &tauri::WebviewWindow, style: &str, corner: &str, cpu: bool) {
    let (ow, oh) = overlay_size(style, cpu);
    let _ = w.set_size(LogicalSize::new(ow, oh));
    if let Ok(Some(m)) = w.primary_monitor() {
        let scale = m.scale_factor();
        let area = m.work_area(); // görev çubuğunu hariç tutar
        let margin = 10.0 * scale;
        let wp = ow * scale;
        let hp = oh * scale;
        let left = area.position.x as f64;
        let top = area.position.y as f64;
        let right = left + area.size.width as f64;
        let bottom = top + area.size.height as f64;
        let x = if corner.ends_with('l') { left + margin } else { right - wp - margin };
        let y = if corner.starts_with('t') { top + margin } else { bottom - hp - margin };
        let _ = w.set_position(PhysicalPosition::new(x as i32, y as i32));
    }
}

fn config_file_path() -> PathBuf {
    let mut dir = dirs::config_dir().unwrap_or_else(|| PathBuf::from("."));
    dir.push("WessAudioDSP");
    let _ = fs::create_dir_all(&dir);
    dir.push("wessaudio_profiles.json");
    dir
}

#[tauri::command]
fn list_audio_devices() -> DeviceListResponse {
    enumerate_devices()
}

#[tauri::command]
fn start_dsp_engine(
    input_id: String,
    output_id: String,
    config: DspConfig,
    state: State<'_, AppState>,
) -> Result<(), String> {
    // Önce eski akışları kapat (aynı cihazı iki kez açmamak için).
    if let Ok(mut active) = state.streams.lock() {
        *active = None;
    }
    if let Ok(mut cfg) = state.config.lock() {
        *cfg = config;
    }
    let streams = start_duplex_engine(
        &input_id,
        &output_id,
        Arc::clone(&state.config),
        Arc::clone(&state.telemetry),
    )?;
    if let Ok(mut active) = state.streams.lock() {
        *active = Some(streams);
    }
    Ok(())
}

#[tauri::command]
fn stop_dsp_engine(state: State<'_, AppState>) -> Result<(), String> {
    if let Ok(mut active) = state.streams.lock() {
        *active = None;
    }
    Ok(())
}

#[tauri::command]
fn update_dsp_config(config: DspConfig, state: State<'_, AppState>) -> Result<(), String> {
    if let Ok(mut cfg) = state.config.lock() {
        *cfg = config;
    }
    Ok(())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct StatusData {
    running: bool,
    muted: bool,
    overlay_style: String,
    overlay_corner: String,
    overlay_cpu: bool,
    cpu_percent: f32,
    mem_mb: f32,
    #[serde(flatten)]
    telemetry: TelemetryData,
}

/// Overlay penceresi bunu sorgular: motor açık mı + anlık seviye.
#[tauri::command]
fn get_status(state: State<'_, AppState>) -> StatusData {
    let running = state.streams.lock().map(|s| s.is_some()).unwrap_or(false);
    let mut telemetry = state.telemetry.lock().map(|t| t.clone()).unwrap_or_default();
    if !running {
        telemetry = TelemetryData::default();
    }
    let muted = state.config.lock().map(|c| c.mute).unwrap_or(false);
    let (overlay_style, overlay_corner, overlay_cpu) = state
        .overlay
        .lock()
        .map(|o| (o.0.clone(), o.1.clone(), o.2))
        .unwrap_or_default();
    let (cpu_percent, mem_mb) = state.usage.lock().map(|u| *u).unwrap_or((0.0, 0.0));
    StatusData {
        running,
        muted,
        overlay_style,
        overlay_corner,
        overlay_cpu,
        cpu_percent,
        mem_mb,
        telemetry,
    }
}

#[tauri::command]
fn set_overlay_visible(app: tauri::AppHandle, visible: bool) -> Result<(), String> {
    if let Some(w) = app.get_webview_window("overlay") {
        if visible {
            w.show().map_err(|e| e.to_string())?;
        } else {
            w.hide().map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}

#[tauri::command]
fn set_overlay(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
    style: String,
    corner: String,
    show_cpu: bool,
) -> Result<(), String> {
    if let Ok(mut o) = state.overlay.lock() {
        *o = (style.clone(), corner.clone(), show_cpu);
    }
    if let Some(w) = app.get_webview_window("overlay") {
        place_overlay(&w, &style, &corner, show_cpu);
    }
    Ok(())
}

/// Windows Ses ayarlarını açar (varsayılan çıkış cihazını değiştirmek için).
#[tauri::command]
fn open_sound_settings() {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        let _ = std::process::Command::new("cmd")
            .args(["/C", "start", "", "ms-settings:sound"])
            .creation_flags(0x0800_0000) // CREATE_NO_WINDOW
            .spawn();
    }
}

/// Sanal mikrofon sürücüsünü (VB-Audio CABLE) resmi siteden indirip kurulum penceresini yönetici olarak açar.
/// Sürücü paketlenmez: lisansı yeniden dağıtıma izin vermez, kullanıcının makinesinde indirilir.
#[tauri::command]
async fn install_virtual_mic() -> Result<String, String> {
    #[cfg(windows)]
    {
        tauri::async_runtime::spawn_blocking(|| {
            use std::os::windows::process::CommandExt;
            let script = r#"
$ErrorActionPreference='Stop'
$d = Join-Path $env:TEMP 'wess-vcable'
if (Test-Path $d) { Remove-Item $d -Recurse -Force }
New-Item -ItemType Directory $d | Out-Null
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
Invoke-WebRequest -UseBasicParsing 'https://download.vb-audio.com/Download_CABLE/VBCABLE_Driver_Pack46.zip' -OutFile (Join-Path $d 'p.zip')
Expand-Archive (Join-Path $d 'p.zip') -DestinationPath $d -Force
$setup = Get-ChildItem $d -Filter 'VBCABLE_Setup_x64.exe' -Recurse | Select-Object -First 1
if (-not $setup) { throw 'Kurulum dosyasi pakette bulunamadi.' }
Start-Process $setup.FullName -Verb RunAs -Wait
"#;
            let out = std::process::Command::new("powershell")
                .args(["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", script])
                .creation_flags(0x0800_0000)
                .output()
                .map_err(|e| format!("PowerShell başlatılamadı: {e}"))?;
            if out.status.success() {
                Ok("Kurulum penceresi kapandı.".to_string())
            } else {
                let err = String::from_utf8_lossy(&out.stderr).trim().to_string();
                Err(if err.is_empty() { "Kurulum tamamlanamadı (yönetici izni verilmemiş olabilir).".into() } else { err })
            }
        })
        .await
        .map_err(|e| e.to_string())?
    }
    #[cfg(not(windows))]
    {
        Err("Sanal mikrofon kurulumu yalnızca Windows'ta çalışır.".to_string())
    }
}

/// Uygulamanın (ve WebView2 alt süreçlerinin) toplam CPU/bellek kullanımını saniyede bir ölçer.
fn spawn_usage_monitor(usage: Arc<Mutex<(f32, f32)>>) {
    use std::collections::HashSet;
    use sysinfo::{Pid, ProcessRefreshKind, ProcessesToUpdate, System};
    std::thread::spawn(move || {
        let me = Pid::from_u32(std::process::id());
        let cores = std::thread::available_parallelism().map(|n| n.get()).unwrap_or(1) as f32;
        let mut sys = match System::new() {
            Ok(s) => s,
            Err(_) => return, // izleme kullanılamıyorsa gösterge 0 kalır, uygulama etkilenmez
        };
        loop {
            sys.refresh_processes_specifics(
                ProcessesToUpdate::All,
                true,
                ProcessRefreshKind::nothing().with_cpu().with_memory(),
            );
            let mut family: HashSet<Pid> = HashSet::from([me]);
            loop {
                let before = family.len();
                for (pid, p) in sys.processes() {
                    if let Some(parent) = p.parent() {
                        if family.contains(&parent) {
                            family.insert(*pid);
                        }
                    }
                }
                if family.len() == before {
                    break;
                }
            }
            let (mut cpu, mut mem) = (0.0_f32, 0.0_f32);
            for pid in &family {
                if let Some(p) = sys.process(*pid) {
                    cpu += p.cpu_usage();
                    mem += p.memory() as f32;
                }
            }
            if let Ok(mut u) = usage.lock() {
                *u = ((cpu / cores).clamp(0.0, 100.0), mem / 1_048_576.0);
            }
            std::thread::sleep(std::time::Duration::from_millis(1000));
        }
    });
}

#[tauri::command]
fn start_headphone_engine(
    state: State<'_, AppState>,
    source_id: String,
    target_id: String,
    config: DspConfig,
) -> Result<(), String> {
    if let Ok(mut active) = state.hp_streams.lock() {
        *active = None;
    }
    if let Ok(mut cfg) = state.hp_config.lock() {
        *cfg = config;
    }
    let streams = start_stereo_engine(
        &source_id,
        &target_id,
        state.hp_config.clone(),
        state.hp_telemetry.clone(),
    )?;
    if let Ok(mut active) = state.hp_streams.lock() {
        *active = Some(streams);
    }
    Ok(())
}

#[tauri::command]
fn stop_headphone_engine(state: State<'_, AppState>) {
    if let Ok(mut active) = state.hp_streams.lock() {
        *active = None;
    }
    if let Ok(mut t) = state.hp_telemetry.lock() {
        *t = TelemetryData::default();
    }
}

#[tauri::command]
fn update_headphone_config(state: State<'_, AppState>, config: DspConfig) {
    if let Ok(mut cfg) = state.hp_config.lock() {
        *cfg = config;
    }
}

#[tauri::command]
fn get_headphone_telemetry(state: State<'_, AppState>) -> TelemetryData {
    state.hp_telemetry.lock().map(|t| t.clone()).unwrap_or_default()
}

#[tauri::command]
fn get_telemetry(state: State<'_, AppState>) -> TelemetryData {
    state
        .telemetry
        .lock()
        .map(|t| t.clone())
        .unwrap_or_default()
}

#[tauri::command]
fn save_profiles(profiles: Vec<DspPreset>) -> Result<(), String> {
    let path = config_file_path();
    let json = serde_json::to_string_pretty(&profiles).map_err(|e| e.to_string())?;
    fs::write(path, json).map_err(|e| e.to_string())
}

#[tauri::command]
fn load_profiles() -> Vec<DspPreset> {
    let path = config_file_path();
    fs::read_to_string(path)
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let state = AppState {
        config: Arc::new(Mutex::new(DspConfig::default())),
        telemetry: Arc::new(Mutex::new(TelemetryData::default())),
        streams: Mutex::new(None),
        hp_config: Arc::new(Mutex::new(DspConfig::default())),
        hp_telemetry: Arc::new(Mutex::new(TelemetryData::default())),
        hp_streams: Mutex::new(None),
        overlay: Mutex::new(("pill".into(), "tr".into(), false)),
        usage: Arc::new(Mutex::new((0.0, 0.0))),
    };

    let mut builder = tauri::Builder::default();
    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        // İkinci kez açılırsa yeni kopya başlatmak yerine mevcut pencereyi öne getir
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.unminimize();
                let _ = w.show();
                let _ = w.set_focus();
            }
        }));
    }
    builder
        .manage(state)
        .setup(|app| {
            let show_i = MenuItem::with_id(app, "show", "WessAudio'yu Göster", true, None::<&str>)?;
            let quit_i = MenuItem::with_id(app, "quit", "Çıkış (Motoru Durdur)", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show_i, &quit_i])?;
            let mut tray = TrayIconBuilder::with_id("main-tray")
                .tooltip("WessAudio DSP — arka planda çalışıyor")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => {
                        if let Some(w) = app.get_webview_window("main") {
                            let _ = w.unminimize();
                            let _ = w.show();
                            let _ = w.set_focus();
                        }
                    }
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        if let Some(window) = tray.app_handle().get_webview_window("main") {
                            let _ = window.unminimize();
                            let _ = window.show();
                            let _ = window.set_focus();
                        }
                    }
                });
            if let Some(icon) = app.default_window_icon() {
                tray = tray.icon(icon.clone());
            }
            tray.build(app)?;

            // Köşede duran, tıklanmayan, her zaman üstte küçük durum göstergesi
            let (ow, oh) = overlay_size("pill", false);
            let overlay = WebviewWindowBuilder::new(
                app,
                "overlay",
                WebviewUrl::App("index.html?overlay=1".into()),
            )
            .title("WessAudio Overlay")
            .inner_size(ow, oh)
            .decorations(false)
            .transparent(true)
            .shadow(false)
            .always_on_top(true)
            .skip_taskbar(true)
            .resizable(false)
            .focused(false)
            .build()?;
            let _ = overlay.set_ignore_cursor_events(true);
            place_overlay(&overlay, "pill", "tr", false);
            spawn_usage_monitor(app.state::<AppState>().usage.clone());
            Ok(())
        })
        .on_window_event(|window, event| {
            // X'e basınca kapanmaz: tepsiye küçülür, ses motoru arkada çalışmaya devam eder.
            // Gerçek çıkış: sistem tepsisi simgesi > sağ tık > "Çıkış".
            if window.label() == "main" {
                if let WindowEvent::CloseRequested { api, .. } = event {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            list_audio_devices,
            start_dsp_engine,
            stop_dsp_engine,
            update_dsp_config,
            get_telemetry,
            get_status,
            set_overlay_visible,
            set_overlay,
            open_sound_settings,
            install_virtual_mic,
            start_headphone_engine,
            stop_headphone_engine,
            update_headphone_config,
            get_headphone_telemetry,
            save_profiles,
            load_profiles,
        ])
        .run(tauri::generate_context!())
        .expect("WessAudio DSP başlatılırken hata oluştu");
}
