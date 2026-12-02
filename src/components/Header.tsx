import { IS_PRO } from "../lib/edition";
import React from "react";
import { Power, Save, RotateCcw, Activity, Cpu, Mic, MicOff } from "lucide-react";
import { OverlayMenu } from "./OverlayMenu";
import { DspPreset, OverlayCorner, OverlayStyle } from "../types/dsp";

interface HeaderProps {
  isRunning: boolean;
  masterBypass: boolean;
  presets: DspPreset[];
  activePresetId: string;
  latencyMs: number;
  cpuLoadPercent: number;
  muted: boolean;
  onToggleMute: () => void;
  overlayOn: boolean;
  overlayStyle: OverlayStyle;
  overlayCorner: OverlayCorner;
  autoStart: boolean;
  overlayCpu: boolean;
  onOverlayCpu: (v: boolean) => void;
  onOverlayOn: (v: boolean) => void;
  onOverlayStyle: (v: OverlayStyle) => void;
  onOverlayCorner: (v: OverlayCorner) => void;
  onAutoStart: (v: boolean) => void;
  onToggleEngine: () => void;
  onToggleBypass: () => void;
  onSelectPreset: (preset: DspPreset) => void;
  onSaveCustomPreset: () => void;
  onReset: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  isRunning,
  masterBypass,
  presets,
  activePresetId,
  latencyMs,
  cpuLoadPercent,
  muted,
  onToggleMute,
  overlayOn,
  overlayStyle,
  overlayCorner,
  autoStart,
  overlayCpu,
  onOverlayCpu,
  onOverlayOn,
  onOverlayStyle,
  onOverlayCorner,
  onAutoStart,
  onToggleEngine,
  onToggleBypass,
  onSelectPreset,
  onSaveCustomPreset,
  onReset,
}) => {
  return (
    <header className="sticky top-0 z-30 border-b border-nardo-700/80 bg-nardo-900/90 backdrop-blur-md px-4 py-2">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
        <div className="flex items-center gap-2.5">
          <div className="flex flex-col">
            <div className="flex items-center gap-2 select-none">
              <span className="text-lg tracking-tight text-white">
                <strong className="font-bold">Boveya</strong>
                <span className="ml-1 font-light text-zinc-400">Audio</span>
              </span>
              {IS_PRO && (
                <span className="rounded bg-orange-500 px-1.5 py-0.5 text-[10px] font-bold leading-none text-zinc-950">PRO</span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <>
          <div className="hidden lg:flex items-center gap-3 rounded-lg border border-nardo-700/70 bg-nardo-950/70 px-3 py-1.5 font-mono text-xs text-zinc-400">
            <span className="flex items-center gap-1.5">
              <Cpu className="h-3.5 w-3.5 text-orange-400" />
              DSP: <strong className="text-zinc-200">{cpuLoadPercent.toFixed(1)}%</strong>
            </span>
            <span className="text-nardo-600">|</span>
            <span>
              Gecikme: <strong className="text-zinc-200">{latencyMs.toFixed(1)} ms</strong>
            </span>
          </div>

          <select
            value={activePresetId}
            onChange={(e) => {
              const found = presets.find((p) => p.id === e.target.value);
              if (found) onSelectPreset(found);
            }}
            className="w-48 rounded-lg border border-nardo-700 bg-nardo-850 px-2 py-1.5 text-xs font-medium text-zinc-100 outline-none transition hover:border-nardo-600 focus:border-orange-500"
          >
            {presets.map((preset) => (
              <option key={preset.id} value={preset.id}>
                [{preset.tag}] {preset.name}
              </option>
            ))}
          </select>

          <button
            onClick={onSaveCustomPreset}
            title="Mevcut Ayarı Profil Olarak Kaydet"
            className="flex items-center gap-1.5 rounded-lg border border-nardo-700 bg-nardo-850 px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-zinc-500 hover:text-white"
          >
            <Save className="h-3.5 w-3.5 text-orange-400" />
            <span className="hidden xl:inline">Kaydet</span>
          </button>

          <button
            onClick={onReset}
            title="Varsayılana Sıfırla"
            className="flex items-center gap-1.5 rounded-lg border border-nardo-700 bg-nardo-850 px-2.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-zinc-500 hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          <button
            onClick={onToggleMute}
            title="Mikrofonu sustur / aç"
            className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
              muted
                ? "border-red-500/60 bg-red-500/20 text-red-300"
                : "border-nardo-700 bg-nardo-850 text-zinc-300 hover:text-white"
            }`}
          >
            {muted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5 text-orange-400" />}
            <span className="hidden lg:inline">{muted ? "SESSİZ" : "Sustur"}</span>
          </button>

          <OverlayMenu
            on={overlayOn}
            style={overlayStyle}
            corner={overlayCorner}
            autoStart={autoStart}
            cpu={overlayCpu}
            onCpu={onOverlayCpu}
            onOn={onOverlayOn}
            onStyle={onOverlayStyle}
            onCorner={onOverlayCorner}
            onAutoStart={onAutoStart}
          />

          <button
            onClick={onToggleBypass}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold tracking-wide transition ${
              masterBypass
                ? "border-amber-500/60 bg-amber-500/20 text-amber-300"
                : "border-nardo-700 bg-nardo-850 text-zinc-400 hover:text-zinc-200"
            }`}
          >
            {masterBypass ? "BYPASS AKTİF" : "BYPASS"}
          </button>

          <button
            onClick={onToggleEngine}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition shadow-lg ${
              isRunning
                ? "bg-orange-500 text-white shadow-orange-500/25 hover:bg-orange-400"
                : "border border-nardo-600 bg-nardo-800 text-zinc-200 hover:border-orange-500/60"
            }`}
          >
            <Power className="h-3.5 w-3.5" />
            {isRunning ? "MOTOR AKTİF" : "MOTORU BAŞLAT"}
          </button>
          </>
        </div>
      </div>
    </header>
  );
};
