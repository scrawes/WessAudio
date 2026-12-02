import React, { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Trash2, Plus, Crosshair } from "lucide-react";
import { AutoRule, DspPreset } from "../types/dsp";

interface Props {
  enabled: boolean;
  onToggle: () => void;
  rules: AutoRule[];
  onRules: (r: AutoRule[]) => void;
  presets: DspPreset[];
  currentExe: string;
}

const SUGGESTIONS = ["discord.exe", "obs64.exe", "zoom.exe", "ms-teams.exe", "teams.exe", "chrome.exe", "msedge.exe", "spotify.exe", "valorant-win64-shipping.exe", "cs2.exe", "fortniteclient-win64-shipping.exe"];

export const AutoProfile: React.FC<Props> = ({ enabled, onToggle, rules, onRules, presets, currentExe }) => {
  const [exe, setExe] = useState("");
  const [presetId, setPresetId] = useState(presets[0]?.id ?? "");
  const [count, setCount] = useState(0);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearInterval(timer.current), []);

  const add = () => {
    const name = exe.trim().toLowerCase();
    if (!name || !presetId) return;
    const file = name.endsWith(".exe") ? name : `${name}.exe`;
    onRules([...rules.filter((r) => r.exe !== file), { id: `r-${Date.now()}`, exe: file, presetId }]);
    setExe("");
  };

  // 5 saniye içinde hedef uygulamaya geçilir; öndeki uygulamanın adı alana yazılır
  const capture = () => {
    setCount(5);
    let left = 5;
    window.clearInterval(timer.current);
    timer.current = window.setInterval(async () => {
      left -= 1;
      setCount(left);
      if (left <= 0) {
        window.clearInterval(timer.current);
        const name = await invoke<string | null>("get_foreground_app").catch(() => null);
        if (name) setExe(name);
      }
    }, 1000);
  };

  return (
    <section className={`rounded-xl border p-3 ${enabled ? "border-nardo-700 bg-nardo-900/90" : "border-nardo-800/80 bg-nardo-900/40"}`}>
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-[13px] font-semibold tracking-wide text-zinc-100">Uygulama Bazlı Otomatik Profil</h2>
          <p className="text-[11px] text-zinc-500">
            Öndeki uygulamaya göre profil kendiliğinden değişir.
            {currentExe && <> Şu an öndeki uygulama: <span className="font-mono text-zinc-300">{currentExe}</span></>}
          </p>
        </div>
        <button type="button" onClick={onToggle} aria-label="Otomatik profili aç/kapat"
          className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${enabled ? "bg-orange-500" : "bg-nardo-700"}`}>
          <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${enabled ? "translate-x-4" : "translate-x-0"}`} />
        </button>
      </div>

      <div className="space-y-1.5">
        {rules.length === 0 && (
          <p className="rounded-lg bg-nardo-950/70 p-2.5 text-[11px] text-zinc-500">
            Henüz kural yok. Aşağıdan bir uygulama ve profil seçerek ilk kuralı ekleyin.
          </p>
        )}
        {rules.map((r) => (
          <div key={r.id} className="flex items-center gap-2 rounded-lg border border-nardo-700/70 bg-nardo-950/70 px-2.5 py-1.5 text-xs">
            <span className="w-52 truncate font-mono text-zinc-200">{r.exe}</span>
            <span className="text-zinc-500">→</span>
            <select value={r.presetId} onChange={(e) => onRules(rules.map((x) => (x.id === r.id ? { ...x, presetId: e.target.value } : x)))}
              className="min-w-0 flex-1 rounded-md border border-nardo-700 bg-nardo-850 px-2 py-1 text-zinc-200">
              {presets.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <button onClick={() => onRules(rules.filter((x) => x.id !== r.id))} aria-label="Kuralı sil"
              className="rounded p-1 text-zinc-500 hover:text-red-400"><Trash2 className="h-3.5 w-3.5" /></button>
          </div>
        ))}
      </div>

      <div className="mt-2.5 flex items-center gap-2">
        <input list="boveya-exes" value={exe} onChange={(e) => setExe(e.target.value)} placeholder="uygulama.exe"
          className="w-52 rounded-md border border-nardo-700 bg-nardo-850 px-2 py-1.5 font-mono text-xs text-zinc-200 placeholder:text-zinc-600" />
        <datalist id="boveya-exes">{SUGGESTIONS.map((s) => <option key={s} value={s} />)}</datalist>
        <select value={presetId} onChange={(e) => setPresetId(e.target.value)}
          className="min-w-0 flex-1 rounded-md border border-nardo-700 bg-nardo-850 px-2 py-1.5 text-xs text-zinc-200">
          {presets.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <button onClick={capture} title="5 saniye içinde hedef uygulamaya geçin"
          className="flex items-center gap-1 rounded-md border border-nardo-700 bg-nardo-850 px-2.5 py-1.5 text-xs text-zinc-300 hover:border-orange-500/60">
          <Crosshair className="h-3.5 w-3.5" />{count > 0 ? `${count}…` : "Öndekini yakala"}
        </button>
        <button onClick={add} className="flex items-center gap-1 rounded-md bg-orange-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-400">
          <Plus className="h-3.5 w-3.5" />Ekle
        </button>
      </div>
    </section>
  );
};
