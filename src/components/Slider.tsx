import React from "react";

interface SliderProps {
  label: string;
  valueText: string;
  min: number;
  max: number;
  step: number;
  value: number;
  disabled?: boolean;
  accent?: boolean;
  onChange: (v: number) => void;
}

export const Slider: React.FC<SliderProps> = ({
  label,
  valueText,
  min,
  max,
  step,
  value,
  disabled,
  accent,
  onChange,
}) => (
  <div className="space-y-1">
    <div className="flex justify-between text-[11px]">
      <span className="text-zinc-400">{label}</span>
      <span className={`font-mono font-semibold ${accent ? "text-orange-400" : "text-zinc-200"}`}>
        {valueText}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="boveya-slider"
    />
  </div>
);
