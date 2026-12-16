// ---- PLACEHOLDERS: set these in .env (see .env.example) ----
export const APP_ID: string = import.meta.env.VITE_DERIV_APP_ID ?? 'YOUR_APP_ID';
// Must equal the Redirect URL you registered for the app on Deriv.
export const REDIRECT_URL: string = import.meta.env.VITE_REDIRECT_URL ?? `${window.location.origin}/`;
export const WS_URL = `wss://ws.derivws.com/websockets/v3?app_id=${APP_ID}`;
export const TICK_SYMBOL = 'R_25';
