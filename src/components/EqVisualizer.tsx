import React from "react";
import { EqBand } from "../types/dsp";

interface EqVisualizerProps {
  bands: EqBand[];
  enabled: boolean;
}

export const EqVisualizer: React.FC<EqVisualizerProps> = ({ bands, enabled }) => {
  const width = 1000;
  const height = 120;
  const midY = height / 2;

  const freqToX = (freq: number) => {
    const minLog = Math.log10(20);
    const maxLog = Math.log10(20000);
    const ratio = (Math.log10(Math.max(20, Math.min(20000, freq))) - minLog) / (maxLog - minLog);
    return ratio * width;
  };

  const gainToY = (gainDb: number) => {
    const clamped = Math.max(-12, Math.min(12, gainDb));
    return midY - (clamped / 12) * (height * 0.4);
  };

  const points: string[] = [];
  const steps = 90;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const freq = Math.pow(10, Math.log10(20) + t * (Math.log10(20000) - Math.log10(20)));
    let totalGain = 0;

    for (const band of bands) {
      const octaves = Math.log2(freq / band.freq);
      if (band.type === "lowshelf") {
        const shelf = 1 / (1 + Math.exp(octaves * 2.5));
        totalGain += band.gainDb * shelf;
      } else if (band.type === "highshelf") {
        const shelf = 1 / (1 + Math.exp(-octaves * 2.5));
        totalGain += band.gainDb * shelf;
      } else {
        const bell = Math.exp(-0.5 * Math.pow(octaves * band.q * 1.8, 2));
        totalGain += band.gainDb * bell;
      }
    }

    const x = t * width;
    const y = enabled ? gainToY(totalGain) : midY;
    points.push(`${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`);
  }

  const pathD = points.join(" ");
  const areaD = `${pathD} L ${width} ${midY} L 0 ${midY} Z`;

  return (
    <div className="relative w-full overflow-hidden rounded-lg border border-nardo-700/80 bg-nardo-950/90 p-2">
      <svg viewBox={`0 0 ${width} ${height}`} className="mx-auto h-28 w-full">
        <line
          x1={0}
          y1={midY}
          x2={width}
          y2={midY}
          stroke="#323742"
          strokeDasharray="4 4"
          strokeWidth={1}
        />
        <path
          d={areaD}
          fill={enabled ? "rgba(249, 115, 22, 0.14)" : "rgba(161, 161, 170, 0.08)"}
        />
        <path
          d={pathD}
          fill="none"
          stroke={enabled ? "#f97316" : "#71717a"}
          strokeWidth={2.2}
        />
        {bands.map((band) => {
          const cx = freqToX(band.freq);
          const cy = enabled ? gainToY(band.gainDb) : midY;
          return (
            <g key={band.id}>
              <circle
                cx={cx}
                cy={cy}
                r={4.5}
                fill={enabled ? "#f97316" : "#52525b"}
                stroke="#ffffff"
                strokeWidth={1.5}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
};
