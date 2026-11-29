import React, { useEffect, useRef, useState } from "react";
import { PictureInPicture2 } from "lucide-react";
import { OverlayCorner, OverlayStyle } from "../types/dsp";

interface Props {
  on: boolean;
  style: OverlayStyle;
  corner: OverlayCorner;
  autoStart: boolean;
  cpu: boolean;
  onCpu: (v: boolean) => void;
  onOn: (v: boolean) => void;
  onStyle: (v: OverlayStyle) => void;
  onCorner: (v: OverlayCorner) => void;
  onAutoStart: (v: boolean) => void;
}

const STYLES: { id: OverlayStyle; name: string; preview: React.ReactNode }[] = [
  { id: "pill", name: "Etiket", preview: <><i className="h-1.5 w-1.5 rounded-full bg-emerald-400" /><b className="text-[8px] text-emerald-400">AKTİF</b></> },
  { id: "dot", name: "Nokta", preview: <i className="h-2 w-2 rounded-full bg-emerald-400" /> },
  { id: "meter", name: "Seviye", preview: <><i className="h-1.5 w-1.5 rounded-full bg-emerald-400" /><i className="h-1 w-8 rounded bg-orange-500" /></> },
  { id: "full", name: "Detaylı", preview: <><i className="h-1.5 w-1.5 rounded-full bg-emerald-400" /><b className="text-[8px] text-zinc-200">Wess</b><b className="text-[8px] text-emerald-400">AKTİF</b></> },
];
const CORNERS: OverlayCorner[] = ["tl", "tr", "bl", "br"];

export const OverlayMenu: React.FC<Props> = (p) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  const Toggle = ({ v, set, label }: { v: boolean; set: (b: boolean) => void; label: string }) => (
    <button onClick={() => set(!v)} className="flex w-full items-center justify-between py-1 text-xs text-zinc-300">
      {label}
      <span className={`relative inline-flex h-4 w-7 rounded-full transition ${v ? "bg-orange-500" : "bg-nardo-700"}`}>
        <span className={`absolute top-0.5 h-3 w-3 rounded-full bg-white transition ${v ? "left-3.5" : "left-0.5"}`} />
      </span>
    </button>
  );

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        title="Overlay ve ayarlar"
        className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
          p.on ? "border-orange-500/50 bg-orange-500/10 text-orange-300" : "border-nardo-700 bg-nardo-850 text-zinc-400 hover:text-zinc-200"
        }`}
      >
        <PictureInPicture2 className="h-3.5 w-3.5" />
        <span className="hidden lg:inline">Overlay</span>
      </button>

      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-64 space-y-3 rounded-xl border border-nardo-700 bg-nardo-900 p-3 shadow-2xl shadow-black/60">
          <Toggle v={p.on} set={p.onOn} label="Overlay göster" />
          <Toggle v={p.cpu} set={p.onCpu} label="CPU (işlem gücü) göstergesi ekle" />

          <div>
            <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Stil</div>
            <div className="grid grid-cols-2 gap-2">
              {STYLES.map((s) => (
                <button
                  key={s.id}
                  onClick={() => p.onStyle(s.id)}
                  className={`rounded-lg border p-2 text-left transition ${
                    p.style === s.id ? "border-orange-500 bg-orange-500/10" : "border-nardo-700 hover:border-nardo-600"
                  }`}
                >
                  <div className="mb-1 flex h-6 items-center justify-center gap-1 rounded-full bg-black/70">{s.preview}</div>
                  <div className="text-[11px] text-zinc-300">{s.name}</div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">Konum</div>
            <div className="grid h-14 grid-cols-2 gap-1.5 rounded-lg border border-nardo-700 bg-nardo-950 p-1.5">
              {CORNERS.map((c) => (
                <button
                  key={c}
                  onClick={() => p.onCorner(c)}
                  className={`flex items-center rounded text-[10px] transition ${c.endsWith("l") ? "justify-start pl-1.5" : "justify-end pr-1.5"} ${
                    p.corner === c ? "bg-orange-500/20 text-orange-300" : "text-zinc-600 hover:bg-nardo-800"
                  }`}
                >
                  {{ tl: "Sol üst", tr: "Sağ üst", bl: "Sol alt", br: "Sağ alt" }[c]}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-nardo-700 pt-2">
            <button onClick={() => { setOpen(false); window.dispatchEvent(new Event("wess-open-setup")); }}
              className="mb-1 w-full rounded-md border border-nardo-700 bg-nardo-950 py-1.5 text-xs font-semibold text-zinc-200 hover:border-orange-500">
              Kurulum sihirbazını aç
            </button>
            <Toggle v={p.autoStart} set={p.onAutoStart} label="Açılınca motoru otomatik başlat" />
            <p className="mt-1 text-[10px] leading-relaxed text-zinc-500">
              Pencereyi kapatınca uygulama sistem tepsisine küçülür ve çalışmaya devam eder. Tamamen kapatmak için tepsi simgesine sağ tıkla → Çıkış.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
