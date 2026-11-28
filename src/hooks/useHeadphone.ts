import { useCallback, useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { DeviceListResponse, DspConfig, DspPreset, TelemetryData } from "../types/dsp";
import { HEADPHONE_PRESETS } from "../presets/headphonePresets";

/** Cihaz adından kulaklık olup olmadığını tahmin et (QCY, AirPods, Buds, Headphones, Jabra vb.) */
export const looksLikeHeadphone = (name: string) =>
  /qcy|airpods|buds|earbud|earphone|headphone|headset|kulakl|jabra|bose|jbl|soundcore|oneplus|oppo|wh-|wf-|pods|tws/i.test(name) &&
  !/hands-?free|cable|voicemeeter|hdmi/i.test(name);

const isTauriEnv = () => typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

const LS_CUSTOM = "wess-hp-custom-v1";
const LS_DEVICE = "wess-hp-device-v1";
const LS_SEL = "wess-hp-sel-v1";

const read = <T,>(key: string, fallback: T): T => {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
};
const write = (key: string, v: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {}
};

interface DeviceMemo {
  presetId: string;
  config: DspConfig;
}
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

/** Kulaklık (SoundHub) motorunun tüm durumu. App'te yaşar: sekmeler arası geçişte motor ve ayarlar korunur. */
export function useHeadphone(devices: DeviceListResponse) {
  const sel = read<{ source?: string; target?: string; presetId?: string }>(LS_SEL, {});
  const [custom, setCustom] = useState<DspPreset[]>(() => read<DspPreset[]>(LS_CUSTOM, []));
  const all = [...HEADPHONE_PRESETS, ...custom];

  const [presetId, setPresetId] = useState<string>(sel.presetId ?? "hp-flat");
  const [config, setConfig] = useState<DspConfig>(() => {
    const p = [...HEADPHONE_PRESETS, ...read<DspPreset[]>(LS_CUSTOM, [])].find((x) => x.id === (sel.presetId ?? "hp-flat"));
    return clone((p ?? HEADPHONE_PRESETS[0]).config);
  });
  const [source, setSource] = useState<string>(sel.source ?? "auto");
  const [target, setTarget] = useState<string>(sel.target ?? "");
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [telemetry, setTelemetry] = useState<TelemetryData | null>(null);

  const targetRef = useRef(target);
  targetRef.current = target;

  // Cihaz listesi gelince geçerli bir kaynak/kulaklık seç
  useEffect(() => {
    const outs = devices.outputs;
    if (outs.length === 0) return;
    if (source !== "auto" && !outs.some((d) => d.id === source)) setSource("auto");
    if (!outs.some((d) => d.id === target)) {
      // Önce bağlı kulaklığı (QCY, AirPods...) bul; yoksa varsayılan olmayan ilk cihaz
      const pick =
        outs.find((d) => looksLikeHeadphone(d.name)) ??
        outs.find((d) => !d.isDefault && !/cable|voicemeeter/i.test(d.name)) ??
        outs[0];
      setTarget(pick.id);
    }
  }, [devices]); // eslint-disable-line react-hooks/exhaustive-deps

  // Seçimleri hatırla
  useEffect(() => {
    write(LS_SEL, { source, target, presetId });
  }, [source, target, presetId]);

  // Kulaklık değişince o kulaklığa özel kayıtlı ayarı yükle
  useEffect(() => {
    if (!target) return;
    const memo = read<Record<string, DeviceMemo>>(LS_DEVICE, {})[target];
    if (memo) {
      setPresetId(memo.presetId);
      setConfig(clone(memo.config));
    }
  }, [target]);

  // Ayar değişince o kulaklık için sakla
  useEffect(() => {
    if (!targetRef.current) return;
    const map = read<Record<string, DeviceMemo>>(LS_DEVICE, {});
    map[targetRef.current] = { presetId, config };
    write(LS_DEVICE, map);
  }, [config, presetId]);

  // Canlı ayar gönder
  useEffect(() => {
    if (running && isTauriEnv()) invoke("update_headphone_config", { config }).catch(() => {});
  }, [config, running]);

  const start = useCallback(async () => {
    if (!isTauriEnv()) {
      setRunning(true);
      return;
    }
    try {
      await invoke("start_headphone_engine", { sourceId: source, targetId: target, config });
      setError("");
      setRunning(true);
    } catch (e) {
      setError(String(e));
      setRunning(false);
    }
  }, [source, target, config]);

  const stop = useCallback(async () => {
    if (isTauriEnv()) await invoke("stop_headphone_engine").catch(() => {});
    setRunning(false);
  }, []);

  // Çalışırken kaynak/kulaklık değişirse kesintisiz yeniden bağlan
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (running) void start();
  }, [source, target]); // eslint-disable-line react-hooks/exhaustive-deps

  // Seviye ölçümü
  useEffect(() => {
    if (!running || !isTauriEnv()) return;
    const t = setInterval(async () => {
      try {
        setTelemetry(await invoke<TelemetryData>("get_headphone_telemetry"));
      } catch {}
    }, 80);
    return () => clearInterval(t);
  }, [running]);

  const selectPreset = (p: DspPreset) => {
    setPresetId(p.id);
    setConfig(clone(p.config));
  };

  const persistCustom = (list: DspPreset[]) => {
    setCustom(list);
    write(LS_CUSTOM, list);
  };
  const saveNew = (name: string) => {
    const p: DspPreset = { id: `hpc-${Date.now()}`, name, tag: "ÖZEL", description: "Kendi kulaklık profilin.", config: clone(config) };
    persistCustom([...custom, p]);
    setPresetId(p.id);
  };
  const updateCurrent = () => persistCustom(custom.map((p) => (p.id === presetId ? { ...p, config: clone(config) } : p)));
  const deleteCurrent = () => {
    persistCustom(custom.filter((p) => p.id !== presetId));
    selectPreset(HEADPHONE_PRESETS[0]);
  };

  return {
    presets: all,
    presetId,
    config,
    setConfig,
    source,
    setSource,
    target,
    setTarget,
    running,
    error,
    clearError: () => setError(""),
    telemetry,
    start,
    stop,
    selectPreset,
    saveNew,
    updateCurrent,
    deleteCurrent,
    activeCustom: custom.find((p) => p.id === presetId),
  };
}
