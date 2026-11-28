import { DspConfig, DspPreset, EqBand } from "../types/dsp";

const band = (id: string, label: string, freq: number, gainDb: number, q: number, type: EqBand["type"] = "peaking"): EqBand =>
  ({ id, label, freq, gainDb, q, type });

// Kulaklık zinciri: sadece EQ + (isteğe bağlı) kompresör + limiter. Mikrofon modülleri kapalı.
const hp = (
  gains: [number, number, number, number, number],
  out: number,
  extra: Partial<DspConfig> = {}
): DspConfig => ({
  masterBypass: false,
  mute: false,
  inputGainDb: 0,
  outputGainDb: out, // "Ses seviyesi / ön kazanç": EQ yükseltince clipping olmasın diye negatif
  hpf: { enabled: false, cutoffHz: 20 },
  noise: { enabled: false, strength: 0.85 },
  gate: { enabled: false, thresholdDb: -60, attackMs: 5, releaseMs: 100 },
  eq: {
    enabled: true,
    bands: [
      band("b1", "Bas", 60, gains[0], 0.7, "lowshelf"),
      band("b2", "Alt-Orta", 250, gains[1], 1.0),
      band("b3", "Orta", 1000, gains[2], 1.0),
      band("b4", "Üst-Orta", 4000, gains[3], 1.2),
      band("b5", "Tiz", 10000, gains[4], 0.7, "highshelf"),
    ],
  },
  deEsser: { enabled: false, freqHz: 7000, thresholdDb: -30, maxReductionDb: 6 },
  compressor: { enabled: false, thresholdDb: -24, ratio: 3, attackMs: 8, releaseMs: 120, makeupDb: 0 },
  limiter: { enabled: true, ceilingDb: -1 },
  ...extra,
});

export const HEADPHONE_PRESETS: DspPreset[] = [
  { id: "hp-flat", name: "Düz (Orijinal)", tag: "FLAT", description: "Hiçbir renklendirme yok, ses olduğu gibi geçer.", config: hp([0, 0, 0, 0, 0], 0) },
  { id: "hp-bass", name: "Bas Güçlendir", tag: "BAS", description: "Derin ve vurucu bas. Hip-hop, EDM ve film efektleri için.", config: hp([6, 1.5, 0, 0, 1], -4.5) },
  { id: "hp-music", name: "Müzik (V Şekli)", tag: "MÜZİK", description: "Güçlü bas + parlak tizler, orta hafif geride. Canlı ve eğlenceli.", config: hp([4, -1.5, -1, 2, 4], -3.5) },
  { id: "hp-fps", name: "Oyun (Ayak Sesi)", tag: "FPS", description: "Alt frekansları kısıp 3–5 kHz'i öne çıkarır: ayak sesi ve yön tespiti netleşir.", config: hp([-3, -2, 0.5, 4.5, 2], -4) },
  { id: "hp-voice", name: "Film / Diyalog", tag: "FİLM", description: "Konuşmaları öne çıkarır, patlamaları dengeler.", config: hp([-1, -1.5, 1.5, 3, 0], -3, { compressor: { enabled: true, thresholdDb: -26, ratio: 2.5, attackMs: 10, releaseMs: 150, makeupDb: 2 } }) },
  { id: "hp-night", name: "Gece Modu", tag: "GECE", description: "Patlama ve bağırmaları sıkıştırır, kısık sesle bile net duyulur.", config: hp([-2, 0, 1, 1.5, 0], -2, { compressor: { enabled: true, thresholdDb: -30, ratio: 4.5, attackMs: 5, releaseMs: 160, makeupDb: 5 }, limiter: { enabled: true, ceilingDb: -3 } }) },
  { id: "hp-vocal", name: "Vokal Odaklı", tag: "VOKAL", description: "Şarkı sözleri ve podcast için orta ve üst-orta frekanslar öne çıkar.", config: hp([-2, -2, 2, 2.5, 1], -3) },
];
