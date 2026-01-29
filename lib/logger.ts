const isDev = process.env.NODE_ENV !== "production";

export const logger = {
  info: (msg: string, ...args: unknown[]) =>
    isDev && console.log(`[solardet] ${msg}`, ...args),
  warn: (msg: string, ...args: unknown[]) =>
    isDev && console.warn(`[solardet] ${msg}`, ...args),
  error: (msg: string, ...args: unknown[]) =>
    console.error(`[solardet] ${msg}`, ...args), // Always log errors
};
