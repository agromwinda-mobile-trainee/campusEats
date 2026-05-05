const DEFAULT_API = "http://74.208.50.178";

/** Base URL publique du backend (sans slash final) — alias explicite pour le module feed vidéo */
export const API_BASE_URL =
  (process.env.EXPO_PUBLIC_API_BASE_URL ?? DEFAULT_API).replace(/\/$/, "");

export const env = {
  apiBaseUrl: API_BASE_URL,
  requestTimeoutMs: 15000,
};
