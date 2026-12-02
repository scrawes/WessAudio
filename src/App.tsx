import React, { startTransition, useEffect, useMemo, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Mic, Volume2, ShieldCheck, AlertTriangle } from "lucide-react";
import { Slider } from "./components/Slider";
import { ProfileDialog } from "./components/ProfileDialog";
import { SetupWizard } from "./components/SetupWizard";
import { prettyDevice, isVirtualMicOut } from "./lib/deviceName";
import { DEFAULT_PRESETS } from "./presets/defaultPresets";
import {
  AutoRule,
  DeviceListResponse,
  DspConfig,
  DspPreset,
  OverlayCorner,
  OverlayStyle,
  TelemetryData,
} from "./types/dsp";
import { Header } from "./components/Header";
import { LevelMeter } from "./components/LevelMeter";
import { VisualizerCanvas } from "./components/VisualizerCanvas";
import { DspModuleCard } from "./components/DspModuleCard";
import { EqVisualizer } from "./components/EqVisualizer";
import { ProPanel } from "./components/ProPanel";
import { AutoProfile } from "./components/AutoProfile";
import { IS_PRO } from "./lib/edition";

const isTauriEnv = () =>
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

const LS_KEY = "boveya-settings-v2";
interface Saved {
  config?: DspConfig;
  presetId?: string;
  input?: string;
  output?: string;
  overlayOn?: boolean;
  overlayStyle?: OverlayStyle;
  overlayCorner?: OverlayCorner;
  overlayCpu?: boolean;
  autoStart?: boolean;
}
const loadSaved = (): Saved => {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) || "{}");
  } catch {
    return {};
  }
};
const SAVED = loadSaved();

type Tab = "clean" | "dynamics" | "eq" | "pro" | "auto";

export default function App() {
  const [presets, setPresets] = useState<DspPreset[]>(DEFAULT_PRESETS);
  const [activePresetId, setActivePresetId] = useState<string>(SAVED.presetId ?? DEFAULT_PRESETS[0].id);
  const [config, setConfig] = useState<DspConfig>(
    SAVED.config ? { ...DEFAULT_PRESETS[0].config, ...SAVED.config } : DEFAULT_PRESETS[0].config
  );
  const [overlayStyle, setOverlayStyle] = useState<OverlayStyle>(SAVED.overlayStyle ?? "pill");
  const [overlayCorner, setOverlayCorner] = useState<OverlayCorner>(SAVED.overlayCorner ?? "tr");
  const [overlayCpu, setOverlayCpu] = useState<boolean>(SAVED.overlayCpu ?? false);
  const [autoStart, setAutoStart] = useState<boolean>(SAVED.autoStart ?? false);
  const [dialog, setDialog] = useState(false);
  const SETUP_KEY = "boveya-setup-v1";
  const [wizard, setWizard] = useState<boolean>(() => {
    try { return isTauriEnv() && !localStorage.getItem(SETUP_KEY); } catch { return false; }
  });
  useEffect(() => {
    const open = () => setWizard(true);
    window.addEventListener("boveya-open-setup", open);
    return () => window.removeEventListener("boveya-open-setup", open);
  }, []);
  const closeWizard = () => {
    try { localStorage.setItem(SETUP_KEY, "1"); } catch { /* yoksay */ }
    setWizard(false);
  };
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [tab, setTab] = useState<Tab>("clean");
  const [autoOn, setAutoOn] = useState<boolean>(() => {
    try { return localStorage.getItem("boveya-pro-auto") === "1"; } catch { return false; }
  });
  const [rules, setRules] = useState<AutoRule[]>(() => {
    try { return JSON.parse(localStorage.getItem("boveya-pro-rules") || "[]"); } catch { return []; }
  });
  const [currentExe, setCurrentExe] = useState("");
  const [overlayOn, setOverlayOn] = useState<boolean>(SAVED.overlayOn ?? true);

  const [devices, setDevices] = useState<DeviceListResponse>({
    inputs: [{ id: "default-in", name: "Varsayılan Mikrofon (Sistem)", isDefault: true }],
    outputs: [{ id: "default-out", name: "CABLE Input (VB-Audio Virtual Cable)", isDefault: true }],
  });
  const [selectedInput, setSelectedInput] = useState<string>(SAVED.input ?? "default-in");
  const [selectedOutput, setSelectedOutput] = useState<string>(SAVED.output ?? "default-out");

  const [telemetry, setTelemetry] = useState<TelemetryData>({
    inputPeakDb: -48,
    outputPeakDb: -46,
    gainReductionDb: 0,
    gateOpen: false,
    cpuLoadPercent: 0.8,
    latencyMs: 5.3,
    spectrum: new Array(32).fill(0.05),
  });

  const simPhaseRef = useRef<number>(0);

  useEffect(() => {
    const init = async () => {
      if (isTauriEnv()) {
        try {
          const devList = await invoke<DeviceListResponse>("list_audio_devices");
          if (devList.inputs.length > 0) {
            setDevices(devList);
            const defIn = devList.inputs.find((d) => d.isDefault) || devList.inputs[0];
            const defOut = devList.outputs.find((d) => d.isDefault) || devList.outputs[0];
            // Önce son kullanılan cihazlar; yoksa varsayılan mikrofon + sanal kablo (varsa)
            const savedIn = devList.inputs.find((d) => d.id === SAVED.input);
            const savedOut = devList.outputs.find((d) => d.id === SAVED.output);
            const cable = devList.outputs.find((d) => isVirtualMicOut(d.name) || /voicemeeter/i.test(d.name));
            const chosenIn = savedIn || defIn;
            const chosenOut = savedOut || cable || defOut;
            if (chosenIn) setSelectedInput(chosenIn.id);
            if (chosenOut) setSelectedOutput(chosenOut.id);
            if (SAVED.autoStart && chosenIn && chosenOut) {
              try {
                await invoke("start_dsp_engine", {
                  inputId: chosenIn.id,
                  outputId: chosenOut.id,
                  config: SAVED.config ? { ...DEFAULT_PRESETS[0].config, ...SAVED.config } : DEFAULT_PRESETS[0].config,
                });
                setIsRunning(true);
              } catch (err) {
                setErrorMsg(String(err));
              }
            }
          }
          const saved = await invoke<DspPreset[]>("load_profiles");
          if (saved && saved.length > 0) {
            setPresets([...DEFAULT_PRESETS, ...saved]);
          }
        } catch (err) {
          console.warn("Tauri cihaz listesi alınamadı:", err);
        }
      }
    };
    init();
  }, []);

  useEffect(() => {
    if (isTauriEnv()) {
      invoke("update_dsp_config", { config }).catch(() => {});
    }
  }, [config]);

  useEffect(() => {
    if (isTauriEnv()) {
      invoke("set_overlay_visible", { visible: overlayOn }).catch(() => {});
    }
  }, [overlayOn]);

  useEffect(() => {
    if (isTauriEnv()) {
      invoke("set_overlay", { style: overlayStyle, corner: overlayCorner, showCpu: overlayCpu }).catch(() => {});
    }
  }, [overlayStyle, overlayCorner, overlayCpu]);

  useEffect(() => {
    try {
      const data: Saved = {
        config,
        presetId: activePresetId,
        input: selectedInput,
        output: selectedOutput,
        overlayOn,
        overlayStyle,
        overlayCorner,
        overlayCpu,
        autoStart,
      };
      localStorage.setItem(LS_KEY, JSON.stringify(data));
    } catch {}
  }, [config, activePresetId, selectedInput, selectedOutput, overlayOn, overlayStyle, overlayCorner, overlayCpu, autoStart]);

  useEffect(() => {
    const timer = setInterval(async () => {
      if (!isRunning) return;
      if (isTauriEnv()) {
        try {
          const data = await invoke<TelemetryData>("get_telemetry");
          setTelemetry(data);
          return;
        } catch {}
      }
      simPhaseRef.current += 0.16;
      const t = simPhaseRef.current;
      const rawLevel = -24 + Math.sin(t) * 9 + Math.cos(t * 2.3) * 4;
      const inDb = Math.max(-60, Math.min(0, rawLevel + config.inputGainDb));
      const gateOpen = !config.gate.enabled || inDb >= config.gate.thresholdDb;
      const gr =
        !config.masterBypass && config.compressor.enabled && gateOpen && inDb > config.compressor.thresholdDb
          ? (inDb - config.compressor.thresholdDb) * (1 - 1 / config.compressor.ratio)
          : 0;
      const outDb = gateOpen
        ? Math.min(
            config.limiter.enabled ? config.limiter.ceilingDb : 0,
            inDb - gr + (config.compressor.enabled ? config.compressor.makeupDb : 0) + config.outputGainDb
          )
        : -60;

      const spectrum = Array.from({ length: 32 }, (_, idx) => {
        if (!gateOpen) return 0.04;
        const energy = Math.max(0.06, (inDb + 60) / 60);
        const shape = Math.exp(-Math.pow((idx - 7) / 9, 2)) * 0.75 + 0.25;
        const jitter = 0.82 + 0.18 * Math.sin(t * 1.9 + idx * 0.6);
        return Math.min(1, energy * shape * jitter);
      });

      setTelemetry({
        inputPeakDb: inDb,
        outputPeakDb: outDb,
        gainReductionDb: gr,
        gateOpen,
        cpuLoadPercent: 0.9,
        latencyMs: 5.3,
        spectrum,
      });
    }, 50);

    return () => clearInterval(timer);
  }, [isRunning, config]);

  const refreshDevices = async () => {
    if (!isTauriEnv()) return;
    try {
      const devList = await invoke<DeviceListResponse>("list_audio_devices");
      if (devList.inputs.length > 0) setDevices(devList);
    } catch (err) {
      setErrorMsg(String(err));
    }
  };

  // Motor çalışırken giriş/çıkış değişirse kesintisiz yeniden bağlan
  const firstDev = useRef(true);
  useEffect(() => {
    if (firstDev.current) {
      firstDev.current = false;
      return;
    }
    if (isRunning && isTauriEnv()) {
      invoke("start_dsp_engine", { inputId: selectedInput, outputId: selectedOutput, config }).catch((err) => {
        setErrorMsg(String(err));
        setIsRunning(false);
      });
    }
  }, [selectedInput, selectedOutput]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleToggleEngine = async () => {
    const next = !isRunning;
    if (isTauriEnv()) {
      try {
        if (next) {
          await invoke("start_dsp_engine", {
            inputId: selectedInput,
            outputId: selectedOutput,
            config,
          });
        } else {
          await invoke("stop_dsp_engine");
        }
      } catch (err) {
        console.error("DSP motor hatası:", err);
        setErrorMsg(String(err));
        setIsRunning(false);
        return false;
      }
    }
    setErrorMsg("");
    setIsRunning(next);
    return true;
  };

  const wizardFinish = async () => {
    const vOut = devices.outputs.find((d) => isVirtualMicOut(d.name));
    const outId = vOut ? vOut.id : selectedOutput;
    setSelectedOutput(outId);
    closeWizard();
    if (isTauriEnv()) {
      try {
        if (isRunning) await invoke("stop_dsp_engine");
        await invoke("start_dsp_engine", { inputId: selectedInput, outputId: outId, config });
        setErrorMsg("");
        setIsRunning(true);
      } catch (err) {
        setErrorMsg(String(err));
        setIsRunning(false);
      }
    }
  };

  // ── Ortamı dinle: sessiz ortamın seviyesini ölç, gate eşiğini ona göre ayarla ──
  const [cal, setCal] = useState<{ active: boolean; progress: number; msg: string }>({
    active: false,
    progress: 0,
    msg: "",
  });

  const calibrateGate = async (seconds: 3 | 5) => {
    if (cal.active) return;
    setCal({ active: true, progress: 0, msg: "" });
    if (!isRunning) {
      const ok = await handleToggleEngine();
      if (!ok) {
        setCal({ active: false, progress: 0, msg: "Ses motoru başlatılamadı. Ayrıntı için hata mesajını inceleyin." });
        return;
      }
      await new Promise((r) => setTimeout(r, 400));
    }
    const samples: number[] = [];
    const t0 = performance.now();
    while (performance.now() - t0 < seconds * 1000) {
      try {
        const t = isTauriEnv()
          ? await invoke<TelemetryData>("get_telemetry")
          : { inputPeakDb: -52 + Math.random() * 4 };
        samples.push(t.inputPeakDb);
      } catch {}
      setCal({ active: true, progress: (performance.now() - t0) / (seconds * 1000), msg: "" });
      await new Promise((r) => setTimeout(r, 50));
    }
    if (samples.length < 5) {
      setCal({ active: false, progress: 0, msg: "Ölçüm alınamadı. Mikrofon girişini kontrol edin." });
      return;
    }
    // Ani sesleri (tık, öksürük) saymamak için %90'lık dilim; üstüne güvenlik payı
    samples.sort((a, b) => a - b);
    const noise = samples[Math.floor(samples.length * 0.9)];
    const thr = Math.round(Math.max(-70, Math.min(-20, noise + 5)));
    set("gate", { enabled: true, thresholdDb: thr });
    setCal({
      active: false,
      progress: 1,
      msg:
        noise > -25
          ? `Ortam gürültüsü yüksek (${noise.toFixed(0)} dB). Gate eşiği ${thr} dB olarak ayarlandı. Daha iyi sonuç için gürültü kaynağını azaltmanız önerilir.`
          : `Ortam seviyesi ${noise.toFixed(0)} dB ölçüldü. Gate eşiği ${thr} dB olarak ayarlandı.`,
    });
  };

  const handleSelectPreset = (preset: DspPreset) => {
    setActivePresetId(preset.id);
    setConfig((prev) => ({ ...DEFAULT_PRESETS[0].config, ...JSON.parse(JSON.stringify(preset.config)), mute: prev.mute }));
  };

  const selectRef = useRef(handleSelectPreset);
  selectRef.current = handleSelectPreset;
  const presetsRef = useRef(presets);
  presetsRef.current = presets;
  const rulesRef = useRef(rules);
  rulesRef.current = rules;

  useEffect(() => {
    try {
      localStorage.setItem("boveya-pro-auto", autoOn ? "1" : "0");
      localStorage.setItem("boveya-pro-rules", JSON.stringify(rules));
    } catch {}
  }, [autoOn, rules]);

  // Pro: öndeki uygulamayı izler ve eşleşen kurala göre profili değiştirir
  useEffect(() => {
    if (!IS_PRO || !isTauriEnv()) return;
    let last = "";
    const id = window.setInterval(async () => {
      const exe = await invoke<string | null>("get_foreground_app").catch(() => null);
      if (!exe || exe === last) return;
      last = exe;
      setCurrentExe(exe);
      if (!autoOn) return;
      const rule = rulesRef.current.find((r) => r.exe === exe);
      const preset = rule && presetsRef.current.find((p) => p.id === rule.presetId);
      if (preset) selectRef.current(preset);
    }, 1500);
    return () => window.clearInterval(id);
  }, [autoOn]);

  const persistCustom = async (list: DspPreset[]) => {
    if (isTauriEnv()) {
      const customOnly = list.filter((p) => p.id.startsWith("custom-"));
      await invoke("save_profiles", { profiles: customOnly }).catch((e) => setErrorMsg(`Profil kaydedilemedi: ${e}`));
    } else {
      try {
        localStorage.setItem("boveya-mic-custom", JSON.stringify(list.filter((p) => p.id.startsWith("custom-"))));
      } catch {}
    }
  };

  const saveNewPreset = async (name: string) => {
    const newPreset: DspPreset = {
      id: `custom-${Date.now()}`,
      name,
      tag: "ÖZEL",
      description: "Kullanıcı tarafından kaydedilen ses işleme ayarı.",
      config: JSON.parse(JSON.stringify(config)),
    };
    const updated = [...presets, newPreset];
    setPresets(updated);
    setActivePresetId(newPreset.id);
    await persistCustom(updated);
  };

  const updatePreset = async () => {
    const updated = presets.map((p) => (p.id === activePresetId ? { ...p, config: JSON.parse(JSON.stringify(config)) } : p));
    setPresets(updated);
    await persistCustom(updated);
  };

  const deletePreset = async () => {
    const updated = presets.filter((p) => p.id !== activePresetId);
    setPresets(updated);
    await persistCustom(updated);
    handleSelectPreset(DEFAULT_PRESETS[0]);
  };

  const activeCustomMic = presets.find((p) => p.id === activePresetId && p.id.startsWith("custom-"));

  const updateBandGain = (bandId: string, gainDb: number) => {
    setConfig((prev) => ({
      ...prev,
      eq: {
        ...prev.eq,
        bands: prev.eq.bands.map((b) => (b.id === bandId ? { ...b, gainDb } : b)),
      },
    }));
  };


  const set = <K extends keyof DspConfig>(key: K, patch: Partial<DspConfig[K]>) =>
    setConfig((p) => ({ ...p, [key]: { ...(p[key] as object), ...patch } }));
  const off = config.masterBypass;
  const fmt = (v: number, d = 1) => (v >= 0 ? `+${v.toFixed(d)}` : v.toFixed(d));

  const tabBtn = (id: Tab, children: React.ReactNode) => (
    <button
      key={id}
      onClick={() => startTransition(() => setTab(id))}
      className={`shrink-0 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold tracking-wide transition ${
        tab === id
          ? "bg-orange-500 text-white shadow shadow-orange-500/30"
          : "bg-nardo-850 text-zinc-400 hover:text-zinc-100"
      }`}
    >
      {children}
    </button>
  );

  const calRef = useRef(calibrateGate);
  calRef.current = calibrateGate;
  // Sekme içeriği yalnızca ayar/sekme değişince yeniden çizilir; saniyede 20 kez gelen seviye verisi buraya dokunmaz
  const tabContent = useMemo(
    () => (
        <div className="min-h-0 flex-1 overflow-y-auto pr-1">
          {tab === "clean" && (
            <div className="grid grid-cols-3 gap-3">
              <DspModuleCard title="AI Gürültü Engelleme" subtitle="Klavye, fan ve arka plan gürültüsü" badge="RNNoise"
                enabled={config.noise.enabled && !off} onToggle={() => set("noise", { enabled: !config.noise.enabled })}>
                <Slider label="Güç" valueText={`%${Math.round(config.noise.strength * 100)}`} min={0} max={1} step={0.05} accent
                  disabled={!config.noise.enabled || off} value={config.noise.strength} onChange={(v) => set("noise", { strength: v })} />
                <p className="text-[11px] leading-relaxed text-zinc-500">Sinir ağı konuşmayı gürültüden ayırır. Yaklaşık 10 ms ek gecikme ekler. Gürültülü ortamlarda %100 önerilir.</p>
              </DspModuleCard>

              <DspModuleCard title="High-Pass" subtitle="Düşük frekanslı uğultu ve titreşim" badge="12 dB/oct"
                enabled={config.hpf.enabled && !off} onToggle={() => set("hpf", { enabled: !config.hpf.enabled })}>
                <Slider label="Kesim" valueText={`${config.hpf.cutoffHz} Hz`} min={20} max={250} step={5} accent
                  disabled={!config.hpf.enabled || off} value={config.hpf.cutoffHz} onChange={(v) => set("hpf", { cutoffHz: v })} />
                <p className="text-[11px] leading-relaxed text-zinc-500">80–110 Hz: sese dokunmadan klima ve klavye titreşimini keser.</p>
              </DspModuleCard>

              <DspModuleCard title="Noise Gate" subtitle="Konuşma aralarında girişi kapatır" badge="Histerezis"
                enabled={config.gate.enabled && !off} onToggle={() => set("gate", { enabled: !config.gate.enabled })}>
                <Slider label="Eşik" valueText={`${config.gate.thresholdDb} dB`} min={-70} max={-15} step={1} accent
                  disabled={!config.gate.enabled || off} value={config.gate.thresholdDb} onChange={(v) => set("gate", { thresholdDb: v })} />
                <div className="grid grid-cols-2 gap-3">
                  <Slider label="Attack" valueText={`${config.gate.attackMs} ms`} min={1} max={50} step={1}
                    disabled={!config.gate.enabled || off} value={config.gate.attackMs} onChange={(v) => set("gate", { attackMs: v })} />
                  <Slider label="Release" valueText={`${config.gate.releaseMs} ms`} min={30} max={500} step={10}
                    disabled={!config.gate.enabled || off} value={config.gate.releaseMs} onChange={(v) => set("gate", { releaseMs: v })} />
                </div>
                              <div className="space-y-1.5 rounded-lg bg-nardo-950/70 p-2">
                  <div className="flex items-center gap-1.5">
                    <span className="flex-1 text-[11px] text-zinc-400">Ortamı dinle (sessiz kal)</span>
                    {([3, 5] as const).map((sec) => (
                      <button
                        key={sec}
                        disabled={cal.active}
                        onClick={() => calRef.current(sec)}
                        className="rounded-md border border-orange-500/40 bg-orange-500/10 px-2 py-1 text-[11px] font-semibold text-orange-300 transition hover:bg-orange-500/20 disabled:opacity-50"
                      >
                        {sec} sn
                      </button>
                    ))}
                  </div>
                  {cal.active && (
                    <div className="space-y-1">
                      <div className="h-1.5 overflow-hidden rounded-full bg-nardo-800">
                        <div className="h-full bg-orange-500 transition-all" style={{ width: `${cal.progress * 100}%` }} />
                      </div>
                      <p className="text-[11px] text-orange-300">Dinleniyor... konuşma, sessiz kal.</p>
                    </div>
                  )}
                  {!cal.active && cal.msg && <p className="text-[11px] leading-snug text-emerald-300">{cal.msg}</p>}
                </div>
              </DspModuleCard>

              <DspModuleCard title="De-Esser" subtitle="S ve Ş seslerindeki keskinliği azaltır" badge="Split-band"
                enabled={config.deEsser.enabled && !off} onToggle={() => set("deEsser", { enabled: !config.deEsser.enabled })}>
                <Slider label="Frekans (erkek 5k · kadın 7k)" valueText={`${(config.deEsser.freqHz / 1000).toFixed(1)} kHz`} min={3000} max={10000} step={100} accent
                  disabled={!config.deEsser.enabled || off} value={config.deEsser.freqHz} onChange={(v) => set("deEsser", { freqHz: v })} />
                <div className="grid grid-cols-2 gap-3">
                  <Slider label="Eşik" valueText={`${config.deEsser.thresholdDb} dB`} min={-60} max={-10} step={1}
                    disabled={!config.deEsser.enabled || off} value={config.deEsser.thresholdDb} onChange={(v) => set("deEsser", { thresholdDb: v })} />
                  <Slider label="Maks. kısma" valueText={`${config.deEsser.maxReductionDb} dB`} min={0} max={12} step={1}
                    disabled={!config.deEsser.enabled || off} value={config.deEsser.maxReductionDb} onChange={(v) => set("deEsser", { maxReductionDb: v })} />
                </div>
              </DspModuleCard>
            </div>
          )}

          {tab === "dynamics" && (
            <div className="grid grid-cols-2 gap-3">
              <DspModuleCard title="Kompresör" subtitle="Ses seviyesini dengeler" badge={`${config.compressor.ratio.toFixed(1)}:1`}
                enabled={config.compressor.enabled && !off} onToggle={() => set("compressor", { enabled: !config.compressor.enabled })}>
                <div className="grid grid-cols-2 gap-3">
                  <Slider label="Threshold" valueText={`${config.compressor.thresholdDb} dB`} min={-40} max={-4} step={1} accent
                    disabled={!config.compressor.enabled || off} value={config.compressor.thresholdDb} onChange={(v) => set("compressor", { thresholdDb: v })} />
                  <Slider label="Ratio" valueText={`${config.compressor.ratio.toFixed(1)}:1`} min={1.2} max={10} step={0.2}
                    disabled={!config.compressor.enabled || off} value={config.compressor.ratio} onChange={(v) => set("compressor", { ratio: v })} />
                  <Slider label="Attack" valueText={`${config.compressor.attackMs} ms`} min={1} max={60} step={1}
                    disabled={!config.compressor.enabled || off} value={config.compressor.attackMs} onChange={(v) => set("compressor", { attackMs: v })} />
                  <Slider label="Release" valueText={`${config.compressor.releaseMs} ms`} min={20} max={400} step={5}
                    disabled={!config.compressor.enabled || off} value={config.compressor.releaseMs} onChange={(v) => set("compressor", { releaseMs: v })} />
                </div>
                <Slider label="Makeup Gain" valueText={`${fmt(config.compressor.makeupDb)} dB`} min={0} max={12} step={0.5}
                  disabled={!config.compressor.enabled || off} value={config.compressor.makeupDb} onChange={(v) => set("compressor", { makeupDb: v })} />
              </DspModuleCard>

              <DspModuleCard title="Soft Limiter" subtitle="Ani yüksek seviyelere karşı üst sınır" badge="Soft-clip"
                enabled={config.limiter.enabled && !off} onToggle={() => set("limiter", { enabled: !config.limiter.enabled })}>
                <Slider label="Tavan (Ceiling)" valueText={`${config.limiter.ceilingDb.toFixed(1)} dBFS`} min={-6} max={0} step={0.1} accent
                  disabled={!config.limiter.enabled || off} value={config.limiter.ceilingDb} onChange={(v) => set("limiter", { ceilingDb: v })} />
                <div className="flex items-start gap-2 rounded-lg bg-nardo-950/70 p-2.5 text-[11px] text-zinc-400">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-orange-400" />
                  <span>Üst sınıra yaklaşan sinyali kademeli olarak sınırlar; sert kırpma oluşmaz.</span>
                </div>
              </DspModuleCard>
            </div>
          )}

          {IS_PRO && tab === "pro" && (
            <ProPanel config={config} off={off} onChange={(pro) => setConfig((p) => ({ ...p, pro }))} />
          )}

          {IS_PRO && tab === "auto" && (
            <AutoProfile enabled={autoOn} onToggle={() => setAutoOn((v) => !v)} rules={rules} onRules={setRules}
              presets={presets} currentExe={currentExe} />
          )}

          {tab === "eq" && (
            <DspModuleCard title="Parametrik Ekolayzer (5 Bant)" subtitle="Ton ve frekans dengesi" badge="Biquad"
              enabled={config.eq.enabled && !off} onToggle={() => set("eq", { enabled: !config.eq.enabled })}>
              <EqVisualizer bands={config.eq.bands} enabled={config.eq.enabled && !off} />
              <div className="grid grid-cols-5 gap-2.5">
                {config.eq.bands.map((b) => (
                  <div key={b.id} className="space-y-1.5 rounded-lg border border-nardo-700/70 bg-nardo-950/70 p-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-zinc-200">{b.label}</span>
                      <span className="font-mono text-[10px] text-zinc-500">
                        {b.freq >= 1000 ? `${(b.freq / 1000).toFixed(1)}k` : `${b.freq}Hz`}
                      </span>
                    </div>
                    <div className="text-center font-mono text-xs font-bold text-orange-400">{fmt(b.gainDb)} dB</div>
                    <input type="range" min={-12} max={12} step={0.5} className="boveya-slider"
                      disabled={!config.eq.enabled || off} value={b.gainDb}
                      onChange={(e) => updateBandGain(b.id, parseFloat(e.target.value))} />
                  </div>
                ))}
              </div>
            </DspModuleCard>
          )}
        </div>
    ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tab, config, off, cal, rules, autoOn, presets, currentExe]
  );

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-nardo-950 text-zinc-100">
      <Header
        isRunning={isRunning}
        masterBypass={config.masterBypass}
        presets={presets}
        activePresetId={activePresetId}
        latencyMs={telemetry.latencyMs}
        cpuLoadPercent={telemetry.cpuLoadPercent}
        muted={config.mute}
        onToggleMute={() => setConfig((p) => ({ ...p, mute: !p.mute }))}
        overlayOn={overlayOn}
        overlayStyle={overlayStyle}
        overlayCorner={overlayCorner}
        autoStart={autoStart}
        overlayCpu={overlayCpu}
        onOverlayCpu={setOverlayCpu}
        onOverlayOn={setOverlayOn}
        onOverlayStyle={setOverlayStyle}
        onOverlayCorner={setOverlayCorner}
        onAutoStart={setAutoStart}
        onToggleEngine={handleToggleEngine}
        onToggleBypass={() => setConfig((prev) => ({ ...prev, masterBypass: !prev.masterBypass }))}
        onSelectPreset={handleSelectPreset}
        onSaveCustomPreset={() => setDialog(true)}
        onReset={() => handleSelectPreset(DEFAULT_PRESETS[0])}
      />

      <SetupWizard
        open={wizard}
        devices={devices}
        input={selectedInput}
        output={selectedOutput}
        desktop={isTauriEnv()}
        onInput={setSelectedInput}
        onOutput={setSelectedOutput}
        onRefresh={refreshDevices}
        onFinish={wizardFinish}
        onClose={closeWizard}
      />
      <ProfileDialog
        open={dialog}
        title="Profili kaydet"
        defaultName="Özel Profilim"
        activeCustomName={activeCustomMic?.name}
        onSaveNew={saveNewPreset}
        onUpdate={updatePreset}
        onDelete={deletePreset}
        onClose={() => setDialog(false)}
      />

      <main className="flex min-h-0 flex-1 flex-col overflow-hidden p-3">
<div className="flex min-h-0 flex-1 flex-col gap-3">
        {errorMsg && (
          <div className="flex items-start gap-2.5 rounded-lg border border-red-500/40 bg-red-500/10 p-2.5 text-xs text-red-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <span className="flex-1">{errorMsg}</span>
            <button className="text-red-300 hover:text-white" onClick={() => setErrorMsg("")}>
              Kapat
            </button>
          </div>
        )}

        <>
        <div className="grid shrink-0 grid-cols-12 gap-3">
          <div className="col-span-5 space-y-2.5 rounded-xl border border-nardo-700 bg-nardo-900/90 p-3">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                  <Mic className="h-3 w-3 text-orange-400" /> Giriş (Mikrofon)
                </label>
                <select
                  value={selectedInput}
                                    onChange={(e) => setSelectedInput(e.target.value)}
                  className="w-full rounded-md border border-nardo-700 bg-nardo-950 px-2 py-1.5 text-[11px] text-zinc-200 outline-none focus:border-orange-500 disabled:opacity-60"
                >
                  {devices.inputs.map((d) => (
                    <option key={d.id} value={d.id}>{prettyDevice(d.name)}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                  <Volume2 className="h-3 w-3 text-orange-400" /> Çıkış (Sanal Mikrofon)
                </label>
                <select
                  value={selectedOutput}
                                    onChange={(e) => setSelectedOutput(e.target.value)}
                  className="w-full rounded-md border border-nardo-700 bg-nardo-950 px-2 py-1.5 text-[11px] text-zinc-200 outline-none focus:border-orange-500 disabled:opacity-60"
                >
                  {devices.outputs.map((d) => (
                    <option key={d.id} value={d.id}>{prettyDevice(d.name)}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Slider label="Pre-Amp" valueText={`${fmt(config.inputGainDb)} dB`} min={-18} max={24} step={0.5} accent
                value={config.inputGainDb} onChange={(v) => setConfig((p) => ({ ...p, inputGainDb: v }))} />
              <Slider label="Master Out" valueText={`${fmt(config.outputGainDb)} dB`} min={-18} max={18} step={0.5}
                value={config.outputGainDb} onChange={(v) => setConfig((p) => ({ ...p, outputGainDb: v }))} />
            </div>
          </div>

          <div className="col-span-7 space-y-2 rounded-xl border border-nardo-700 bg-nardo-900/90 p-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Sinyal</span>
              <span className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold ${
                telemetry.gateOpen ? "bg-emerald-500/15 text-emerald-400" : "bg-nardo-800 text-zinc-400"}`}>
                GATE: {telemetry.gateOpen ? "AÇIK" : "KAPALI"}
              </span>
            </div>
            <VisualizerCanvas spectrum={telemetry.spectrum} isRunning={isRunning} masterBypass={config.masterBypass} />
            <div className="grid grid-cols-3 gap-3">
              <LevelMeter label="Input" db={telemetry.inputPeakDb} accentColor="emerald" />
              <LevelMeter label="Gain Red." db={telemetry.gainReductionDb} inverted accentColor="amber" />
              <LevelMeter label="Output" db={telemetry.outputPeakDb} accentColor="orange" />
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {tabBtn("clean", "Temizlik")}
          {tabBtn("dynamics", "Dinamik")}
          {tabBtn("eq", "Ekolayzer")}
          {IS_PRO && tabBtn("pro", "Pro Modüller")}
          {IS_PRO && tabBtn("auto", "Otomatik Profil")}
          <span className="ml-auto hidden min-w-0 truncate text-[11px] text-zinc-500 md:block">
            {presets.find((p) => p.id === activePresetId)?.description}
          </span>
        </div>

        {tabContent}
        </>
</div>
      </main>
    </div>
  );
}
