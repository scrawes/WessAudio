// Cihaz adları Windows'ta göründüğü gibi gösterilir; Discord/OBS'te aynı adı seçebilesin diye.
export const isVirtualMicOut = (name: string) => /cable input|vb-audio/i.test(name);
export const isVirtualMicIn = (name: string) => /cable output/i.test(name);
export const prettyDevice = (name: string): string => name;
