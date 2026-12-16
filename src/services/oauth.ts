import { APP_ID } from '../config';

export interface Account { loginid: string; token: string; currency: string; isDemo: boolean }
const KEY = 'deriv_accounts', ACTIVE = 'deriv_active';

/** Deriv OAuth redirect login. The redirect URL is the one registered for your app_id on Deriv. */
export const loginUrl = () => `https://oauth.deriv.com/oauth2/authorize?app_id=${APP_ID}&l=EN&brand=deriv`;

/** Parses ?acct1=VRTC..&token1=..&cur1=USD&acct2=CR..&token2=.. from the redirect. */
export function parseRedirect(search: string): Account[] {
  const q = new URLSearchParams(search), out: Account[] = [];
  for (let i = 1; q.get(`acct${i}`); i++) {
    const loginid = q.get(`acct${i}`)!, token = q.get(`token${i}`);
    if (token) out.push({ loginid, token, currency: q.get(`cur${i}`) ?? 'USD', isDemo: loginid.startsWith('VRTC') });
  }
  return out;
}

export function initAccounts(): Account[] {
  const fromUrl = parseRedirect(window.location.search);
  if (fromUrl.length) {
    sessionStorage.setItem(KEY, JSON.stringify(fromUrl));
    sessionStorage.removeItem(ACTIVE);
    window.history.replaceState({}, '', window.location.pathname); // remove tokens from the address bar
    return fromUrl;
  }
  try { return JSON.parse(sessionStorage.getItem(KEY) || '[]'); } catch { return []; }
}
export const saveActive = (id: string) => sessionStorage.setItem(ACTIVE, id);
export const loadActive = () => sessionStorage.getItem(ACTIVE);
export const clearAccounts = () => { sessionStorage.removeItem(KEY); sessionStorage.removeItem(ACTIVE); };
