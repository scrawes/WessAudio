import React from "react";

interface LevelMeterProps {
  label: string;
  db: number;
  minDb?: number;
  maxDb?: number;
  inverted?: boolean;
  accentColor?: "orange" | "emerald" | "amber";
}

export const LevelMeter: React.FC<LevelMeterProps> = ({
  label,
  db,
  minDb = -60,
  maxDb = 0,
  inverted = false,
  accentColor = "orange",
}) => {
  const clamped = Math.max(minDb, Math.min(maxDb, db));
  const ratio = inverted
    ? Math.min(1, Math.max(0, Math.abs(db) / 24))
    : (clamped - minDb) / (maxDb - minDb);

  const percent = Math.round(ratio * 100);
  const isClipping = !inverted && db >= -0.5;

  const barColor = isClipping
    ? "bg-red-500"
    : accentColor === "emerald"
    ? "bg-emerald-400"
    : accentColor === "amber"
    ? "bg-amber-400"
    : "bg-gradient-to-r from-orange-600 via-orange-500 to-amber-400";

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-medium uppercase tracking-wider text-zinc-400">{label}</span>
        <span
          className={`font-mono font-semibold ${
            isClipping ? "text-red-400" : "text-zinc-200"
          }`}
        >
          {inverted ? `-${Math.abs(db).toFixed(1)} dB` : `${db <= -59.5 ? "-∞" : db.toFixed(1)} dB`}
        </span>
      </div>
      <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-nardo-950 border border-nardo-700/80">
        <div
          className={`h-full transition-all duration-75 ${barColor}`}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
};
