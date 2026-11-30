import React, { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { OverlayCorner, OverlayStyle, StatusData } from "../types/dsp";

const isTauri = () => typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

// Rust tarafındaki overlay_size ile aynı genişlikler
const STYLE_W: Record<OverlayStyle, number> = { pill: 104, dot: 22, meter: 92, full: 150 };

/** Köşede duran küçük durum göstergesi (ayrı, tıklanmayan pencere). 4 stil + isteğe bağlı CPU. */
export const Overlay: React.FC = () => {
  const params = new URLSearchParams(window.location.search);
  const [st, setSt] = useState<{
    running: boolean;
    muted: boolean;
    level: number;
    style: OverlayStyle;
    corner: OverlayCorner;
    cpuOn: boolean;
    cpu: number;
  }>({
    running: false,
    muted: false,
    level: -60,
    style: (params.get("style") as OverlayStyle) || "pill",
    corner: (params.get("corner") as OverlayCorner) || "tr",
    cpuOn: params.has("cpu"),
    cpu: parseFloat(params.get("cpu") || "0"),
  });

  useEffect(() => {
    document.documentElement.style.background = "transparent";
    document.body.style.background = "transparent";
    document.body.style.overflow = "hidden";
    const t = setInterval(async () => {
      if (!isTauri()) return;
      try {
        const s = await invoke<StatusData>("get_status");
        setSt({
          running: s.running,
          muted: s.muted,
          level: s.outputPeakDb,
          style: s.overlayStyle,
          corner: s.overlayCorner,
          cpuOn: s.overlayCpu,
          cpu: s.cpuPercent,
        });
      } catch {}
    }, 100);
    return () => clearInterval(t);
  }, []);

  const on = st.running && !st.muted;
  const color = !st.running ? "red" : st.muted ? "amber" : "emerald";
  const dotCls = { red: "bg-red-500", amber: "bg-amber-400", emerald: "bg-emerald-400" }[color];
  const textCls = { red: "text-red-400", amber: "text-amber-300", emerald: "text-emerald-400" }[color];
  const ringCls = { red: "border-red-500/60", amber: "border-amber-400/60", emerald: "border-emerald-500/60" }[color];
  const label = !st.running ? "KAPALI" : st.muted ? "SESSİZ" : "AKTİF";
  const pct = on ? Math.max(0, Math.min(100, ((st.level + 60) / 60) * 100)) : 0;

  const Dot = (
    <span className="relative flex h-2 w-2 shrink-0">
      {on && <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 ${dotCls}`} />}
      <span className={`relative inline-flex h-2 w-2 rounded-full ${dotCls}`} />
    </span>
  );
  const shell = `flex h-full items-center rounded-full border bg-black/75 backdrop-blur ${ringCls}`;
  const w = { width: STYLE_W[st.style] };

  let status: React.ReactNode;
  if (st.style === "dot")
    status = <div style={w} className={`${shell} justify-center`}><span className="scale-125">{Dot}</span></div>;
  else if (st.style === "meter")
    status = (
      <div style={w} className={`${shell} justify-center gap-2 px-2`}>
        {Dot}
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-700">
          <div className="h-full bg-orange-500 transition-all duration-75" style={{ width: `${pct}%` }} />
        </div>
      </div>
    );
  else if (st.style === "full")
    status = (
      <div style={w} className={`${shell} gap-1.5 px-2.5`}>
        {Dot}
        <span className="select-none text-[10px] font-semibold text-zinc-100">
          Boveya<span className="font-normal text-zinc-400">Audio</span>
        </span>
        <span className={`select-none text-[9px] font-bold ${textCls}`}>{label}</span>
        <div className="ml-auto h-1 w-6 overflow-hidden rounded-full bg-zinc-700">
          <div className="h-full bg-orange-500 transition-all duration-75" style={{ width: `${pct}%` }} />
        </div>
      </div>
    );
  else
    status = (
      <div style={w} className={`${shell} justify-center gap-1.5 px-2.5`}>
        {Dot}
        <span className={`select-none text-[10px] font-bold tracking-wide ${textCls}`}>{label}</span>
      </div>
    );

  const cpuColor = st.cpu < 10 ? "text-emerald-400" : st.cpu < 30 ? "text-amber-300" : "text-red-400";
  const cpuPill = st.cpuOn && (
    <div style={{ width: 66 }} className="flex h-full items-center justify-center gap-1 rounded-full border border-zinc-600/60 bg-black/75 backdrop-blur">
      <span className="select-none text-[9px] font-semibold text-zinc-400">CPU</span>
      <span className={`select-none font-mono text-[10px] font-bold ${cpuColor}`}>{st.cpu.toFixed(1)}%</span>
    </div>
  );

  // Sağ köşelerde durum hapı ekran kenarında kalır, CPU hapı onun soluna gelir
  const dir = st.corner.endsWith("r") ? "flex-row-reverse" : "flex-row";
  return (
    <div className={`flex h-screen w-screen items-center gap-1.5 ${dir}`}>
      {status}
      {cpuPill}
    </div>
  );
};
