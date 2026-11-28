import React, { useEffect, useRef } from "react";

interface VisualizerCanvasProps {
  spectrum: number[];
  isRunning: boolean;
  masterBypass: boolean;
}

export const VisualizerCanvas: React.FC<VisualizerCanvasProps> = ({
  spectrum,
  isRunning,
  masterBypass,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const w = rect.width;
    const h = rect.height;

    ctx.clearRect(0, 0, w, h);

    ctx.strokeStyle = "rgba(75, 82, 98, 0.22)";
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const y = (h / 4) * i;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const bars = spectrum.length || 32;
    const gap = 4;
    const barWidth = Math.max(3, (w - gap * (bars - 1)) / bars);

    for (let i = 0; i < bars; i++) {
      const val = isRunning ? Math.max(0.04, Math.min(1, spectrum[i] ?? 0.04)) : 0.04;
      const barHeight = val * (h - 14);
      const x = i * (barWidth + gap);
      const y = h - barHeight;

      const grad = ctx.createLinearGradient(0, y, 0, h);
      if (masterBypass) {
        grad.addColorStop(0, "#a1a1aa");
        grad.addColorStop(1, "#3f3f46");
      } else {
        grad.addColorStop(0, "#fb923c");
        grad.addColorStop(0.55, "#f97316");
        grad.addColorStop(1, "rgba(249, 115, 22, 0.15)");
      }

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(x, y, barWidth, barHeight, [3, 3, 0, 0]);
      ctx.fill();
    }
  }, [spectrum, isRunning, masterBypass]);

  return (
    <div className="relative h-20 w-full overflow-hidden rounded-xl border border-nardo-700/80 bg-nardo-950/90 p-2">
      <canvas ref={canvasRef} className="h-full w-full block" />
      <div className="pointer-events-none absolute top-2 right-3 flex items-center gap-2 font-mono text-[10px] text-zinc-500">
        <span>20 Hz</span>
        <span>•</span>
        <span>1 kHz</span>
        <span>•</span>
        <span>20 kHz</span>
      </div>
    </div>
  );
};
