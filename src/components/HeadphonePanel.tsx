import { prettyDevice } from "../lib/deviceName";
import React from "react";
import { AlertTriangle, Headphones, Info, Power, RefreshCw, Save, Volume2 } from "lucide-react";
import { DeviceListResponse } from "../types/dsp";
import { invoke } from "@tauri-apps/api/core";
import { looksLikeHeadphone, useHeadphone } from "../hooks/useHeadphone";
import { Slider } from "./Slider";
import { LevelMeter } from "./LevelMeter";
import { EqVisualizer } from "./EqVisualizer";

type HP = ReturnType<typeof useHeadphone>;

interface Props {
  hp: HP;
  devices: DeviceListResponse;
  onRefresh: () => void;
  onSave: () => void;
}

const fmt = (v: number) => (v >= 0 ? `+${v.toFixed(1)}` : v.toFixed(1));

export const HeadphonePanel: React.FC<Props> = ({ hp, devices, onRefresh, onSave }) => {
  const { config } = hp;
  const targetName = prettyDevice(devices.outputs.find((d) => d.id === hp.target)?.name ?? "");
  const defaultName = prettyDevice(devices.outputs.find((d) => d.isDefault)?.name ?? "");
  const sourceName = prettyDevice(hp.source === "auto" ? (devices.outputs.find((d) => d.isDefault)?.name ?? "") : devices.outputs.find((d) => d.id === hp.source)?.name ?? "");
  const handsFree = /hands-?free/i.test(targetName);
  const sameDevice = !!sourceName && sourceName === targetName;
  const label = (d: { name: string; isDefault: boolean }) =>
    `${looksLikeHeadphone(d.name) ? "🎧 " : ""}${prettyDevice(d.name)}${d.isDefault ? "  (Windows varsayılanı)" : ""}`;
  const out = hp.telemetry;

  const setBand = (id: string, gainDb: number) =>
    hp.setConfig((p) => ({ ...p, eq: { ...p.eq, bands: p.eq.bands.map((b) => (b.id === id ? { ...b, gainDb } : b)) } }));

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto pr-1 [scrollbar-gutter:stable]">
      {hp.error && (
        <div className="flex items-start gap-2.5 rounded-lg border border-red-500/40 bg-red-500/10 p-2.5 text-xs text-red-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
          <span className="flex-1">{hp.error}</span>
          <button className="text-red-300 hover:text-white" onClick={hp.clearError}>Kapat</button>
        </div>
      )}

      <div className="grid shrink-0 grid-cols-12 gap-3">
        <div className="col-span-8 space-y-2.5 rounded-xl border border-nardo-700 bg-nardo-900/90 p-3">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                <Volume2 className="h-3 w-3 text-orange-400" /> Kaynak (sistem sesi)
              </label>
              <select value={hp.source} onChange={(e) => hp.setSource(e.target.value)}
                className="w-full rounded-md border border-nardo-700 bg-nardo-950 px-2 py-1.5 text-[11px] text-zinc-200 outline-none focus:border-orange-500">
                <option value="auto">Otomatik: Windows varsayılan çıkışı{defaultName ? ` (${defaultName})` : ""}</option>
                {devices.outputs.map((d) => <option key={d.id} value={d.id}>{label(d)}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                <Headphones className="h-3 w-3 text-orange-400" /> Kulaklık (kablolu / kablosuz)
              </label>
              <div className="flex gap-1.5">
                <select value={hp.target} onChange={(e) => hp.setTarget(e.target.value)}
                  className="min-w-0 flex-1 rounded-md border border-nardo-700 bg-nardo-950 px-2 py-1.5 text-[11px] text-zinc-200 outline-none focus:border-orange-500">
                  {devices.outputs.map((d) => <option key={d.id} value={d.id}>{label(d)}</option>)}
                </select>
                <button onClick={onRefresh} title="Cihazları yenile (yeni bağlanan kulaklık için)"
                  className="rounded-md border border-nardo-700 bg-nardo-850 px-2 text-zinc-300 hover:text-white">
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {sameDevice ? (
            <div className="space-y-1.5 rounded-md bg-amber-500/10 px-2.5 py-2 text-[11px] leading-relaxed text-amber-200">
              <p>
                <b>{targetName}</b> şu an Windows'un varsayılan çıkışı, yani oyun/müzik doğrudan ona gidiyor. Araya girebilmem için sesin başka bir cihaza gitmesi gerekir:
              </p>
              <ol className="list-decimal space-y-0.5 pl-4">
                <li>Windows Ses ayarlarında varsayılan çıkışı hoparlör/monitör yap, sonra onu <b>sessize al</b> (yakalama sessizde de çalışır).</li>
                <li>Burada <b>Başlat</b>'a bas: ses hoparlörden alınıp EQ'dan geçerek {targetName} kulaklığına gelir.</li>
              </ol>
              <button onClick={() => invoke("open_sound_settings").catch(() => {})}
                className="rounded-md border border-amber-400/50 bg-amber-400/10 px-2.5 py-1 font-semibold text-amber-100 hover:bg-amber-400/20">
                Windows Ses Ayarlarını Aç
              </button>
            </div>
          ) : (
            sourceName && targetName && (
              <p className="rounded-md bg-emerald-500/10 px-2.5 py-1.5 text-[11px] text-emerald-300">
                Hazır: <b>{sourceName}</b> sesi → EQ → <b>{targetName}</b>. Sadece kulaklıkta duymak için "{sourceName}" cihazını Windows'ta sessize al.
              </p>
            )
          )}
          {handsFree && (
            <p className="rounded-md bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-300">
              "Hands-Free/Headset" Bluetooth'un düşük kaliteli arama modu. Müzik için listedeki "Stereo" cihazını seç.
            </p>
          )}

          <div className="flex items-center gap-3">
            <button onClick={hp.running ? hp.stop : hp.start}
              className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-bold tracking-wide transition ${
                hp.running ? "bg-orange-500 text-white shadow-lg shadow-orange-500/30" : "bg-nardo-800 text-zinc-300 hover:text-white"}`}>
              <Power className="h-4 w-4" /> {hp.running ? "KULAKLIK AKTİF" : "KULAKLIĞI BAŞLAT"}
            </button>
            <div className="flex-1">
              <LevelMeter label="Çıkış" db={out?.outputPeakDb ?? -60} accentColor="orange" />
            </div>
          </div>
        </div>

        <div className="col-span-4 space-y-2.5 rounded-xl border border-nardo-700 bg-nardo-900/90 p-3">
          <Slider label="Ön kazanç (clipping önler)" valueText={`${fmt(config.outputGainDb)} dB`} min={-12} max={6} step={0.5} accent
            value={config.outputGainDb} onChange={(v) => hp.setConfig((p) => ({ ...p, outputGainDb: v }))} />
          <button onClick={() => hp.setConfig((p) => ({ ...p, masterBypass: !p.masterBypass }))}
            className={`w-full rounded-lg border py-1.5 text-xs font-semibold transition ${
              config.masterBypass ? "border-orange-500 bg-orange-500/15 text-orange-300" : "border-nardo-700 bg-nardo-850 text-zinc-400 hover:text-zinc-100"}`}>
            {config.masterBypass ? "BYPASS AÇIK (orijinal ses)" : "A/B karşılaştır: Bypass"}
          </button>
          <button onClick={onSave}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-nardo-700 bg-nardo-850 py-1.5 text-xs text-zinc-300 hover:text-white">
            <Save className="h-3.5 w-3.5" /> Profil olarak kaydet
          </button>
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap gap-1.5">
        {hp.presets.map((p) => (
          <button key={p.id} onClick={() => hp.selectPreset(p)} title={p.description}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              hp.presetId === p.id ? "bg-orange-500 text-white shadow shadow-orange-500/30" : "bg-nardo-850 text-zinc-400 hover:text-zinc-100"}`}>
            {p.name}
          </button>
        ))}
      </div>
      <p className="-mt-1 shrink-0 text-[11px] text-zinc-500">
        {hp.presets.find((p) => p.id === hp.presetId)?.description} · Ayarlar seçili kulaklığa özel hatırlanır.
      </p>

      <div className={`shrink-0 rounded-xl border border-nardo-700 bg-nardo-900/90 p-3 ${config.masterBypass ? "opacity-60" : ""}`}>
        <EqVisualizer bands={config.eq.bands} enabled={!config.masterBypass} />
        <div className="mt-2 grid grid-cols-5 gap-2.5">
          {config.eq.bands.map((b) => (
            <div key={b.id} className="space-y-1.5 rounded-lg border border-nardo-700/70 bg-nardo-950/70 p-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-zinc-200">{b.label}</span>
                <span className="font-mono text-[10px] text-zinc-500">{b.freq >= 1000 ? `${b.freq / 1000}k` : `${b.freq}Hz`}</span>
              </div>
              <div className="text-center font-mono text-xs font-bold text-orange-400">{fmt(b.gainDb)} dB</div>
              <input type="range" min={-12} max={12} step={0.5} className="wess-slider" value={b.gainDb}
                onChange={(e) => setBand(b.id, parseFloat(e.target.value))} />
            </div>
          ))}
        </div>
      </div>

      <details className="shrink-0 rounded-xl border border-nardo-700 bg-nardo-900/60 p-3 text-[11px] leading-relaxed text-zinc-400">
        <summary className="flex cursor-pointer items-center gap-1.5 font-semibold text-zinc-300">
          <Info className="h-3.5 w-3.5 text-orange-400" /> Nasıl çalışır? (ilk kurulum)
        </summary>
        <p className="mt-2"><b>Kablosuz için sanal mikrofon gerekmez.</b> Uygulama, Windows'un varsayılan çıkışındaki sesi yakalar (sessize alınsa da), EQ'dan geçirir ve seçtiğin kulaklığa verir. Kablolu, Bluetooth, USB, hepsi aynı çalışır.</p>
        <ol className="mt-2 list-decimal space-y-1 pl-4">
          <li>Windows varsayılan çıkışı = hoparlör/monitör (kulaklık <b>değil</b>). Sesi kapat (sessize al).</li>
          <li>Burada Kulaklık = bağlı kulaklığın (örn. 🎧 QCY H3 Lite) → Başlat.</li>
          <li>Kulaklığı değiştirince onun ayarı otomatik gelir.</li>
        </ol>
        <p className="mt-2">
          Kulaklık Windows'un varsayılanı olarak kalsın istiyorsan sanal mikrofonu (CABLE Input) kullan: Windows'ta varsayılan çıkışı ona yap,
          Kaynak olarak onu seç. Mikrofon motorunun çıkışı da aynı cihazı kullanıyorsa ikinci bir sanal cihaz gerekir.
        </p>
      </details>
    </div>
  );
};
