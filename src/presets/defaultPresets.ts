import { DspConfig, DspPreset, EqBand, ProConfig } from "../types/dsp";

const band3 = (thresholdDb: number) => ({ thresholdDb, ratio: 2.5, gainDb: 0 });

export const DEFAULT_PRO: ProConfig = {
  multiband: {
    enabled: false, lowHz: 250, highHz: 3500, attackMs: 8, releaseMs: 120,
    low: band3(-26), mid: band3(-28), high: band3(-32),
  },
  warmth: { enabled: false, drive: 0.35, mix: 0.5 },
  reverb: { enabled: false, room: 0.35, damping: 0.5, mix: 0.12 },
};

const band = (
  id: string,
  label: string,
  freq: number,
  gainDb: number,
  q: number,
  type: EqBand["type"] = "peaking"
): EqBand => ({ id, label, freq, gainDb, q, type });

const base = (over: Partial<DspConfig> & { bands: EqBand[] }): DspConfig => {
  const { bands, ...rest } = over;
  return {
    masterBypass: false,
    mute: false,
    inputGainDb: 3,
    outputGainDb: 1,
    hpf: { enabled: true, cutoffHz: 85 },
    noise: { enabled: true, strength: 0.85 },
    gate: { enabled: true, thresholdDb: -46, attackMs: 4, releaseMs: 150 },
    eq: { enabled: true, bands },
    deEsser: { enabled: true, freqHz: 6000, thresholdDb: -32, maxReductionDb: 6 },
    compressor: { enabled: true, thresholdDb: -20, ratio: 3, attackMs: 12, releaseMs: 100, makeupDb: 4 },
    limiter: { enabled: true, ceilingDb: -1 },
    pro: DEFAULT_PRO,
    ...rest,
  };
};

// Değerler: High-pass ~80-100 Hz, 200-300 Hz çamurluk kesimi, 3-5 kHz netlik,
// 10 kHz+ hava; sıra: Gate → EQ → De-esser → Kompresör → Limiter.
export const DEFAULT_PRESETS: DspPreset[] = [
  {
    id: "broadcast-pro",
    name: "Yayın & Podcast",
    tag: "YAYIN",
    description: "Dengeli ton, temiz orta bantlar ve kontrollü dinamik. Çoğu mikrofon için başlangıç ayarı.",
    config: base({
      bands: [
        band("b1", "Low", 100, 1.5, 0.7, "lowshelf"),
        band("b2", "Mud", 250, -3.5, 1.4),
        band("b3", "Body", 1200, 0.5, 1.0),
        band("b4", "Presence", 4000, 2.5, 1.2),
        band("b5", "Air", 10500, 2.0, 0.7, "highshelf"),
      ],
    }),
  },
  {
    id: "gaming-comms",
    name: "Discord & Oyun",
    tag: "OYUN",
    description: "Yüksek gürültü bastırma, sıkı gate ve güçlü kompresyon. Anlaşılırlık odaklıdır.",
    config: base({
      inputGainDb: 4,
      outputGainDb: 1.5,
      hpf: { enabled: true, cutoffHz: 110 },
      noise: { enabled: true, strength: 0.95 },
      gate: { enabled: true, thresholdDb: -40, attackMs: 2, releaseMs: 120 },
      compressor: { enabled: true, thresholdDb: -22, ratio: 4, attackMs: 6, releaseMs: 80, makeupDb: 5 },
      limiter: { enabled: true, ceilingDb: -0.8 },
      bands: [
        band("b1", "Low", 110, -1.5, 0.8, "lowshelf"),
        band("b2", "Mud", 300, -4, 1.6),
        band("b3", "Body", 1400, 1.5, 1.1),
        band("b4", "Presence", 3800, 3.5, 1.3),
        band("b5", "Air", 9500, 1.5, 0.8, "highshelf"),
      ],
    }),
  },
  {
    id: "male-deep",
    name: "Erkek / Kalın Ses",
    tag: "ERKEK",
    description: "Alt-orta bantlardaki boğukluğu azaltır, netliği artırır. De-esser 5 kHz civarında çalışır.",
    config: base({
      hpf: { enabled: true, cutoffHz: 90 },
      deEsser: { enabled: true, freqHz: 5000, thresholdDb: -32, maxReductionDb: 6 },
      bands: [
        band("b1", "Low", 100, 0, 0.7, "lowshelf"),
        band("b2", "Mud", 220, -3.5, 1.3),
        band("b3", "Body", 1000, 0.5, 1.0),
        band("b4", "Presence", 3500, 2.5, 1.2),
        band("b5", "Air", 10000, 2.0, 0.7, "highshelf"),
      ],
    }),
  },
  {
    id: "female-bright",
    name: "Kadın / İnce Ses",
    tag: "KADIN",
    description: "Tiz bantları yumuşatır, sıcaklık ekler. De-esser 7 kHz civarında çalışır.",
    config: base({
      hpf: { enabled: true, cutoffHz: 100 },
      deEsser: { enabled: true, freqHz: 7000, thresholdDb: -33, maxReductionDb: 7 },
      bands: [
        band("b1", "Low", 120, 1.0, 0.7, "lowshelf"),
        band("b2", "Mud", 280, -2.5, 1.4),
        band("b3", "Body", 1200, 0.5, 1.0),
        band("b4", "Presence", 4500, 2.0, 1.2),
        band("b5", "Air", 11500, 1.5, 0.7, "highshelf"),
      ],
    }),
  },
  {
    id: "noisy-room",
    name: "Gürültülü Oda",
    tag: "GÜRÜLTÜ",
    description: "Fan, klima ve klavye gürültüsü için sıkı gate ve yüksek High-Pass. Ses biraz incelir.",
    config: base({
      inputGainDb: 5,
      hpf: { enabled: true, cutoffHz: 130 },
      noise: { enabled: true, strength: 1 },
      gate: { enabled: true, thresholdDb: -36, attackMs: 2, releaseMs: 100 },
      compressor: { enabled: true, thresholdDb: -22, ratio: 4, attackMs: 8, releaseMs: 80, makeupDb: 4 },
      bands: [
        band("b1", "Low", 120, -2, 0.8, "lowshelf"),
        band("b2", "Mud", 300, -3, 1.5),
        band("b3", "Body", 1300, 1.0, 1.0),
        band("b4", "Presence", 3800, 2.5, 1.3),
        band("b5", "Air", 9000, 0.5, 0.8, "highshelf"),
      ],
    }),
  },
  {
    id: "studio-vocal",
    name: "Stüdyo Vokal",
    tag: "STÜDYO",
    description: "Doğal dinamiği koruyan hafif kompresyon ve belirgin üst harmonikler.",
    config: base({
      inputGainDb: 2,
      outputGainDb: 0.5,
      hpf: { enabled: true, cutoffHz: 75 },
      gate: { enabled: true, thresholdDb: -52, attackMs: 6, releaseMs: 180 },
      compressor: { enabled: true, thresholdDb: -17, ratio: 2.5, attackMs: 15, releaseMs: 110, makeupDb: 2 },
      limiter: { enabled: true, ceilingDb: -1.2 },
      bands: [
        band("b1", "Low", 85, 1.0, 0.7, "lowshelf"),
        band("b2", "Mud", 240, -2, 1.4),
        band("b3", "Body", 1000, 0.5, 1.0),
        band("b4", "Presence", 4800, 2.0, 1.2),
        band("b5", "Air", 12500, 3.0, 0.7, "highshelf"),
      ],
    }),
  },
  {
    id: "raw-bypass",
    name: "Saf Sinyal (Bypass)",
    tag: "BYPASS",
    description: "Tüm modüller devre dışıdır. Mikrofon sinyali işlenmeden iletilir.",
    config: base({
      masterBypass: true,
      inputGainDb: 0,
      outputGainDb: 0,
      hpf: { enabled: false, cutoffHz: 80 },
      noise: { enabled: false, strength: 0.85 },
      gate: { enabled: false, thresholdDb: -48, attackMs: 5, releaseMs: 120 },
      deEsser: { enabled: false, freqHz: 6000, thresholdDb: -32, maxReductionDb: 6 },
      compressor: { enabled: false, thresholdDb: -18, ratio: 3, attackMs: 10, releaseMs: 100, makeupDb: 0 },
      limiter: { enabled: false, ceilingDb: -0.5 },
      bands: [
        band("b1", "Low", 90, 0, 0.8, "lowshelf"),
        band("b2", "Mud", 260, 0, 1.4),
        band("b3", "Body", 1200, 0, 1.1),
        band("b4", "Presence", 4200, 0, 1.4),
        band("b5", "Air", 11000, 0, 0.7, "highshelf"),
      ],
    }),
  },
];
