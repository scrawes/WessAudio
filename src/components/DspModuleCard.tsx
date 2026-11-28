import React from "react";

interface DspModuleCardProps {
  title: string;
  subtitle: string;
  enabled: boolean;
  onToggle: () => void;
  badge?: string;
  children: React.ReactNode;
}

export const DspModuleCard: React.FC<DspModuleCardProps> = ({
  title,
  subtitle,
  enabled,
  onToggle,
  badge,
  children,
}) => (
  <section
    className={`rounded-xl border p-3 transition-all ${
      enabled
        ? "border-nardo-700 bg-nardo-900/90 shadow-lg shadow-black/25"
        : "border-nardo-800/80 bg-nardo-900/40 opacity-75"
    }`}
  >
    <div className="mb-2.5 flex items-center justify-between gap-2">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <h2 className="truncate text-[13px] font-semibold tracking-wide text-zinc-100">{title}</h2>
          {badge && (
            <span className="rounded bg-nardo-800 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
              {badge}
            </span>
          )}
        </div>
        <p className="truncate text-[11px] text-zinc-500">{subtitle}</p>
      </div>
      <button
        type="button"
        onClick={onToggle}
        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
          enabled ? "bg-orange-500" : "bg-nardo-700"
        }`}
        aria-label={`${title} aç/kapat`}
      >
        <span
          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
            enabled ? "translate-x-4" : "translate-x-0"
          }`}
        />
      </button>
    </div>
    <div className="space-y-2.5">{children}</div>
  </section>
);
