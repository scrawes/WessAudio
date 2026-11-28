import React, { useEffect, useRef, useState } from "react";
import { Save, Trash2, X } from "lucide-react";

interface Props {
  open: boolean;
  title: string;
  defaultName: string;
  /** Aktif profil özel (kullanıcının kendi profili) ise güncelle/sil gösterilir */
  activeCustomName?: string;
  onSaveNew: (name: string) => void;
  onUpdate: () => void;
  onDelete: () => void;
  onClose: () => void;
}

/** window.prompt Tauri/WebView2'de çalışmadığı için kendi isim penceremiz. */
export const ProfileDialog: React.FC<Props> = ({
  open,
  title,
  defaultName,
  activeCustomName,
  onSaveNew,
  onUpdate,
  onDelete,
  onClose,
}) => {
  const [name, setName] = useState(defaultName);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setName(defaultName);
      setTimeout(() => inputRef.current?.select(), 30);
    }
  }, [open, defaultName]);

  if (!open) return null;
  const submit = () => {
    if (name.trim()) {
      onSaveNew(name.trim());
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4" onMouseDown={onClose}>
      <div
        className="w-full max-w-sm space-y-3 rounded-xl border border-nardo-700 bg-nardo-900 p-4 shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-zinc-100">{title}</h3>
          <button onClick={onClose} className="text-zinc-500 hover:text-zinc-200">
            <X className="h-4 w-4" />
          </button>
        </div>

        <input
          ref={inputRef}
          value={name}
          maxLength={40}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          placeholder="Profil adı"
          className="w-full rounded-lg border border-nardo-700 bg-nardo-950 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-orange-500"
        />
        <button
          onClick={submit}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-orange-500 py-2 text-sm font-semibold text-white hover:bg-orange-400"
        >
          <Save className="h-4 w-4" /> Yeni profil olarak kaydet
        </button>

        {activeCustomName && (
          <div className="space-y-2 border-t border-nardo-700 pt-3">
            <p className="text-[11px] text-zinc-500">
              Seçili özel profil: <span className="text-zinc-300">{activeCustomName}</span>
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => {
                  onUpdate();
                  onClose();
                }}
                className="rounded-lg border border-nardo-700 bg-nardo-850 py-1.5 text-xs text-zinc-200 hover:border-orange-500"
              >
                Üzerine yaz (Güncelle)
              </button>
              <button
                onClick={() => {
                  onDelete();
                  onClose();
                }}
                className="flex items-center justify-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/10 py-1.5 text-xs text-red-300 hover:bg-red-500/20"
              >
                <Trash2 className="h-3.5 w-3.5" /> Sil
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
