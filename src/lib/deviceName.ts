// Sanal mikrofon sürücüsü Windows'ta "CABLE ..." adıyla görünür; uygulamada kendi adımızla gösteriyoruz.
export const isVirtualMicOut = (name: string) => /cable input|vb-audio/i.test(name);
export const isVirtualMicIn = (name: string) => /cable output/i.test(name);

export const prettyDevice = (name: string): string => {
  if (/cable input/i.test(name)) return "WessAudio Sanal Mikrofon (CABLE Input)";
  if (/cable output/i.test(name)) return "WessAudio Sanal Mikrofon (CABLE Output)";
  return name;
};
