// Pro uygulaması `npm run build:pro` ile (VITE_PRO=1) üretilir.
export const IS_PRO = (import.meta as unknown as { env: Record<string, string> }).env.VITE_PRO === "1";
export const APP_NAME = IS_PRO ? "Boveya Audio Pro" : "Boveya Audio";
