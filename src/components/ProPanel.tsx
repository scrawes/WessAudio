import React from "react";
import { DspModuleCard } from "./DspModuleCard";
import { Slider } from "./Slider";
import { BandComp, DspConfig, ProConfig } from "../types/dsp";

interface Props {
  config: DspConfig;
  off: boolean;
  onChange: (pro: ProConfig) => void;
}

const fmt = (v: number, d = 1) => (v >= 0 ? `+${v.toFixed(d)}` : v.toFixed(d));

export const ProPanel: React.FC<Props> = ({ config, off, onChange }) => {
  const pro = config.pro;
  const mb = pro.multiband;
  const patch = <K extends keyof ProConfig>(key: K, p: Partial<ProConfig[K]>) =>
    onChange({ ...pro, [key]: { ...pro[key], ...p } });
  const patchBand = (key: "low" | "mid" | "high", p: Partial<BandComp>) =>
    patch("multiband", { [key]: { ...mb[key], ...p } });

  const bands: { key: "low" | "mid" | "high"; label: string; range: string }[] = [
    { key: "low", label: "Alt bant", range: `< ${mb.lowHz} Hz` },
    { key: "mid", label: "Orta bant", range: `${mb.lowHz} Hz – ${(mb.highHz / 1000).toFixed(1)} kHz` },
    { key: "high", label: "Üst bant", range: `> ${(mb.highHz / 1000).toFixed(1)} kHz` },
  ];

  return (
    <div className="space-y-3">
      <DspModuleCard title="Çok Bantlı Kompresör" subtitle="Alt, orta ve üst frekansları ayrı ayrı sıkıştırır" badge="3 bant"
        enabled={mb.enabled && !off} onToggle={() => patch("multiband", { enabled: !mb.enabled })}>
        <div className="grid grid-cols-4 gap-3">
          <Slider label="Alt kesişim" valueText={`${mb.lowHz} Hz`} min={100} max={800} step={10} accent
            disabled={!mb.enabled || off} value={mb.lowHz} onChange={(v) => patch("multiband", { lowHz: v })} />
          <Slider label="Üst kesişim" valueText={`${(mb.highHz / 1000).toFixed(1)} kHz`} min={2000} max={8000} step={100} accent
            disabled={!mb.enabled || off} value={mb.highHz} onChange={(v) => patch("multiband", { highHz: v })} />
          <Slider label="Attack" valueText={`${mb.attackMs} ms`} min={1} max={60} step={1}
            disabled={!mb.enabled || off} value={mb.attackMs} onChange={(v) => patch("multiband", { attackMs: v })} />
          <Slider label="Release" valueText={`${mb.releaseMs} ms`} min={20} max={400} step={10}
            disabled={!mb.enabled || off} value={mb.releaseMs} onChange={(v) => patch("multiband", { releaseMs: v })} />
        </div>
        <div className="grid grid-cols-3 gap-3">
          {bands.map((b) => (
            <div key={b.key} className="space-y-1.5 rounded-lg border border-nardo-700/70 bg-nardo-950/70 p-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-zinc-200">{b.label}</span>
                <span className="font-mono text-[10px] text-zinc-500">{b.range}</span>
              </div>
              <Slider label="Eşik" valueText={`${mb[b.key].thresholdDb} dB`} min={-60} max={0} step={1} accent
                disabled={!mb.enabled || off} value={mb[b.key].thresholdDb} onChange={(v) => patchBand(b.key, { thresholdDb: v })} />
              <Slider label="Oran" valueText={`${mb[b.key].ratio.toFixed(1)}:1`} min={1} max={10} step={0.5}
                disabled={!mb.enabled || off} value={mb[b.key].ratio} onChange={(v) => patchBand(b.key, { ratio: v })} />
              <Slider label="Kazanç" valueText={`${fmt(mb[b.key].gainDb)} dB`} min={-12} max={12} step={0.5}
                disabled={!mb.enabled || off} value={mb[b.key].gainDb} onChange={(v) => patchBand(b.key, { gainDb: v })} />
            </div>
          ))}
        </div>
      </DspModuleCard>

      <div className="grid grid-cols-2 gap-3">
        <DspModuleCard title="Sıcaklık" subtitle="Hafif doyum ile sese dolgunluk katar" badge="Saturation"
          enabled={pro.warmth.enabled && !off} onToggle={() => patch("warmth", { enabled: !pro.warmth.enabled })}>
          <Slider label="Doyum" valueText={`%${Math.round(pro.warmth.drive * 100)}`} min={0} max={1} step={0.05} accent
            disabled={!pro.warmth.enabled || off} value={pro.warmth.drive} onChange={(v) => patch("warmth", { drive: v })} />
          <Slider label="Karışım" valueText={`%${Math.round(pro.warmth.mix * 100)}`} min={0} max={1} step={0.05}
            disabled={!pro.warmth.enabled || off} value={pro.warmth.mix} onChange={(v) => patch("warmth", { mix: v })} />
        </DspModuleCard>

        <DspModuleCard title="Oda Efekti" subtitle="Sese hafif bir oda yankısı ekler" badge="Reverb"
          enabled={pro.reverb.enabled && !off} onToggle={() => patch("reverb", { enabled: !pro.reverb.enabled })}>
          <div className="grid grid-cols-3 gap-3">
            <Slider label="Oda" valueText={`%${Math.round(pro.reverb.room * 100)}`} min={0} max={1} step={0.05} accent
              disabled={!pro.reverb.enabled || off} value={pro.reverb.room} onChange={(v) => patch("reverb", { room: v })} />
            <Slider label="Sönüm" valueText={`%${Math.round(pro.reverb.damping * 100)}`} min={0} max={1} step={0.05}
              disabled={!pro.reverb.enabled || off} value={pro.reverb.damping} onChange={(v) => patch("reverb", { damping: v })} />
            <Slider label="Seviye" valueText={`%${Math.round(pro.reverb.mix * 100)}`} min={0} max={0.6} step={0.02}
              disabled={!pro.reverb.enabled || off} value={pro.reverb.mix} onChange={(v) => patch("reverb", { mix: v })} />
          </div>
        </DspModuleCard>
      </div>
    </div>
  );
};
