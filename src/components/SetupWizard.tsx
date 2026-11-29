import React, { useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Check, Mic, Plug, Rocket, X, Loader2 } from "lucide-react";
import { DeviceListResponse } from "../types/dsp";
import { isVirtualMicIn, isVirtualMicOut, prettyDevice } from "../lib/deviceName";

interface Props {
  open: boolean;
  devices: DeviceListResponse;
  input: string;
  output: string;
  desktop: boolean;
  onInput: (id: string) => void;
  onOutput: (id: string) => void;
  onRefresh: () => Promise<void>;
  onFinish: () => void;
  onClose: () => void;
}

const STEPS = [
  { icon: Mic, title: "Mikrofonunu seç" },
  { icon: Plug, title: "Sanal mikrofon" },
  { icon: Rocket, title: "Discord / OBS" },
];

export const SetupWizard: React.FC<Props> = (p) => {
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    if (p.open) { setStep(0); setMsg(""); setErr(""); }
  }, [p.open]);

  const realMics = useMemo(() => p.devices.inputs.filter((d) => !isVirtualMicIn(d.name)), [p.devices]);
  const vOut = p.devices.outputs.find((d) => isVirtualMicOut(d.name));
  const vIn = p.devices.inputs.find((d) => isVirtualMicIn(d.name));

  if (!p.open) return null;

  const install = async () => {
    setBusy(true); setErr(""); setMsg("Sürücü indiriliyor. Windows izin isteyince Evet de, açılan pencerede Install Driver'a bas.");
    try {
      await invoke<string>("install_virtual_mic");
      await p.onRefresh();
      setMsg("Kurulum penceresi kapandı. Aşağıda durum yeşil olmazsa bilgisayarı yeniden başlat, sonra sihirbazı yine aç.");
    } catch (e) {
      setErr(String(e)); setMsg("");
    } finally { setBusy(false); }
  };

  const finish = () => {
    if (vOut) p.onOutput(vOut.id);
    p.onFinish();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-label="Kurulum sihirbazı">
      <div className="w-full max-w-[560px] rounded-2xl border border-nardo-700 bg-nardo-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-nardo-700 px-5 py-3">
          <div className="text-sm font-bold text-zinc-100">Kurulum sihirbazı</div>
          <button onClick={p.onClose} aria-label="Kapat" className="rounded p-1 text-zinc-400 hover:text-white"><X className="h-4 w-4" /></button>
        </div>

        <ol className="flex gap-2 px-5 pt-4">
          {STEPS.map((s, i) => (
            <li key={s.title} className={`flex flex-1 items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold ${
              i === step ? "border-orange-500 bg-orange-500/10 text-orange-300" : i < step ? "border-emerald-500/40 text-emerald-400" : "border-nardo-700 text-zinc-500"}`}>
              {i < step ? <Check className="h-3.5 w-3.5" /> : <s.icon className="h-3.5 w-3.5" />}
              <span className="truncate">{s.title}</span>
            </li>
          ))}
        </ol>

        <div className="min-h-[210px] space-y-3 px-5 py-4 text-xs text-zinc-300">
          {step === 0 && (
            <>
              <p>Konuşurken kullandığın gerçek mikrofonu seç. WessAudio bu sesi temizleyip işler.</p>
              <select value={p.input} onChange={(e) => p.onInput(e.target.value)}
                className="w-full rounded-md border border-nardo-700 bg-nardo-950 px-2 py-2 text-xs text-zinc-100 outline-none focus:border-orange-500">
                {realMics.map((d) => <option key={d.id} value={d.id}>{prettyDevice(d.name)}{d.isDefault ? "  (Windows varsayılanı)" : ""}</option>)}
              </select>
              <p className="text-zinc-500">Sadece kulaklık EQ'sunu kullanacaksan bu adımı geçebilirsin.</p>
            </>
          )}

          {step === 1 && (
            <>
              <p>Discord, OBS ve Zoom'un temizlenmiş sesi duyabilmesi için bilgisayarda sanal bir mikrofon olması gerekir. WessAudio sesi bu mikrofona gönderir.</p>
              <div className={`flex items-center gap-2 rounded-lg border px-3 py-2 font-semibold ${vOut ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" : "border-amber-500/40 bg-amber-500/10 text-amber-200"}`}>
                {vOut ? <Check className="h-4 w-4" /> : <Plug className="h-4 w-4" />}
                {vOut ? "Sanal mikrofon kurulu ve hazır." : "Sanal mikrofon bulunamadı."}
              </div>
              {!vOut && (
                p.desktop ? (
                  <>
                    <button onClick={install} disabled={busy}
                      className="flex items-center gap-2 rounded-lg bg-orange-500 px-4 py-2 text-xs font-bold text-white disabled:opacity-60">
                      {busy && <Loader2 className="h-4 w-4 animate-spin" />} Sanal mikrofonu kur
                    </button>
                    <p className="text-[11px] text-zinc-500">Sürücü VB-Audio'nun resmi sitesinden indirilir. Yönetici izni ister, kurulum 1 dakika sürer.</p>
                  </>
                ) : <p className="text-zinc-500">Kurulum yalnızca masaüstü uygulamasında çalışır.</p>
              )}
              {msg && <p className="text-[11px] text-sky-300">{msg}</p>}
              {err && <p className="text-[11px] text-red-300">{err}</p>}
              {!vOut && <p className="text-[11px] text-zinc-500">Sadece kulaklık EQ'sunu kullanacaksan bu adımı geçebilirsin.</p>}
            </>
          )}

          {step === 2 && (
            <>
              <p>Son olarak Discord veya OBS'te mikrofon olarak şunu seç:</p>
              <div className="rounded-lg border border-nardo-700 bg-nardo-950 px-3 py-2 font-mono text-[12px] text-orange-300">
                {vIn ? vIn.name : "CABLE Output (VB-Audio Virtual Cable)"}
              </div>
              <p className="text-zinc-500">Windows bu cihazı sürücünün kendi adıyla gösterir. WessAudio içinde aynı cihaz "WessAudio Sanal Mikrofon" olarak geçer.</p>
              <p>Hazırsan motoru başlatalım. Pencereyi kapatsan da uygulama tepsiden çalışmaya devam eder.</p>
            </>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-nardo-700 px-5 py-3">
          <button onClick={step === 0 ? p.onClose : () => setStep(step - 1)} className="rounded-lg px-3 py-1.5 text-xs text-zinc-400 hover:text-white">
            {step === 0 ? "Şimdi değil" : "Geri"}
          </button>
          {step < 2 ? (
            <button onClick={() => setStep(step + 1)} className="rounded-lg bg-orange-500 px-4 py-1.5 text-xs font-bold text-white">
              {step === 1 && !vOut ? "Geç" : "İleri"}
            </button>
          ) : (
            <button onClick={finish} className="rounded-lg bg-orange-500 px-4 py-1.5 text-xs font-bold text-white">Motoru başlat</button>
          )}
        </div>
      </div>
    </div>
  );
};
