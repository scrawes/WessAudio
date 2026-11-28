export interface EqBand {
  id: string;
  label: string;
  freq: number;
  gainDb: number;
  q: number;
  type: "lowshelf" | "peaking" | "highshelf";
}

export interface DspConfig {
  masterBypass: boolean;
  mute: boolean;
  inputGainDb: number;
  outputGainDb: number;
  hpf: {
    enabled: boolean;
    cutoffHz: number;
  };
  noise: {
    enabled: boolean;
    strength: number;
  };
  gate: {
    enabled: boolean;
    thresholdDb: number;
    attackMs: number;
    releaseMs: number;
  };
  eq: {
    enabled: boolean;
    bands: EqBand[];
  };
  deEsser: {
    enabled: boolean;
    freqHz: number;
    thresholdDb: number;
    maxReductionDb: number;
  };
  compressor: {
    enabled: boolean;
    thresholdDb: number;
    ratio: number;
    attackMs: number;
    releaseMs: number;
    makeupDb: number;
  };
  limiter: {
    enabled: boolean;
    ceilingDb: number;
  };
}

export interface DspPreset {
  id: string;
  name: string;
  tag: string;
  description: string;
  config: DspConfig;
}

export interface AudioDeviceInfo {
  id: string;
  name: string;
  isDefault: boolean;
}

export interface DeviceListResponse {
  inputs: AudioDeviceInfo[];
  outputs: AudioDeviceInfo[];
}

export interface TelemetryData {
  inputPeakDb: number;
  outputPeakDb: number;
  gainReductionDb: number;
  gateOpen: boolean;
  cpuLoadPercent: number;
  latencyMs: number;
  spectrum: number[];
}

export interface StatusData extends TelemetryData {
  running: boolean;
  muted: boolean;
  overlayStyle: OverlayStyle;
  overlayCorner: OverlayCorner;
  overlayCpu: boolean;
  cpuPercent: number;
  memMb: number;
}

export type OverlayStyle = "pill" | "dot" | "meter" | "full";
export type OverlayCorner = "tr" | "tl" | "br" | "bl";
