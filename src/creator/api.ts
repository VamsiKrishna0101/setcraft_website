import type {
  AdminCreator, Application, ApplicationFilters, ApplicationInput, Dashboard, Invite, Page, PayoutMethod, PlatformId, Profile, PublicCode, Role, Terms, WithdrawalList,
} from './types';

const env = import.meta.env as Record<string, string | boolean | undefined>;

/** Backend base URL. Set VITE_API_URL in .env.local / the hosting provider (e.g. https://api.setcraft.fit). */
const API_URL = String(env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '');

/** Sample data instead of a backend: `npm run dev:demo`. Never part of a production build. */
export const isDemo = import.meta.env.DEV && import.meta.env.MODE === 'demo';

/** From Google Cloud Console. Without it, the Google button stays hidden. */
export const GOOGLE_CLIENT_ID = String(env.VITE_GOOGLE_CLIENT_ID || '');

const TOKEN_KEY = 'setcraft.creator.token';
const ROLE_KEY = 'setcraft.creator.role';

export interface Session { token: string; role: Role }
export const session = {
  get(): Session | null {
    try {
      const token = sessionStorage.getItem(TOKEN_KEY);
      return token ? { token, role: sessionStorage.getItem(ROLE_KEY) === 'admin' ? 'admin' : 'creator' } : null;
    } catch { return null; }
  },
  /** Returns false when the browser blocks storage, because the next page could not read the session. */
  set({ token, role }: Session): boolean {
    try { sessionStorage.setItem(TOKEN_KEY, token); sessionStorage.setItem(ROLE_KEY, role); return true; } catch { return false; }
  },
  clear() {
    try { sessionStorage.removeItem(TOKEN_KEY); sessionStorage.removeItem(ROLE_KEY); } catch { /* ignore */ }
  },
};

export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  if (import.meta.env.DEV && isDemo) return (await import('./demo')).handle(method, path, body, session.get()) as Promise<T>;
  const token = session.get()?.token;
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Could not reach SetCraft. Check your connection and try again.', 0);
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(response.status === 429
      ? 'Too many attempts. Wait a few minutes and try again.'
      : (data as { error?: string }).error || 'Something went wrong. Try again.', response.status);
  }
  return data as T;
}
const data = <T,>(p: Promise<{ data: T }>) => p.then(r => r.data);
const id = encodeURIComponent;

// Public
export const submitApplication = (input: ApplicationInput) => data(request<{ data: { id: string; email: string } }>('POST', '/api/creator/applications', input));
export const resendVerification = (email: string) => request('POST', '/api/creator/applications/resend', { email });
export const verifyApplication = (token: string) => data(request<{ data: { name: string } }>('POST', '/api/creator/applications/verify', { token }));
export const fetchCode = (code: string) => data(request<{ data: PublicCode }>('GET', `/api/creator/codes/${id(code)}`));
export const recordClick = (code: string, platform: PlatformId) => request('POST', '/api/creator/clicks', { code, platform });

// Sign-in. `role` is new: a backend that does not send it yet is treated as "creator".
type LoginResult = { token: string; role?: Role };
export const login = (email: string, password: string) => request<LoginResult>('POST', '/api/creator/login', { email, password });
/** `credential` is the ID token from Google. The backend must verify it. */
/** For creators who sign in to the app with Apple or Google: a 6-digit code by email. */
export const sendLoginCode = (email: string) => request<{ sent: boolean }>('POST', '/api/creator/login/code', { email });
export const loginWithCode = (email: string, code: string) => request<LoginResult>('POST', '/api/creator/login/code/verify', { email, code });
export const loginWithGoogle = (credential: string) => request<LoginResult>('POST', '/api/creator/login/google', { credential });
export const forgotPassword = (email: string) => request('POST', '/api/creator/password/forgot', { email });
export const setPasswordWithToken = (token: string, password: string) => request<LoginResult>('POST', '/api/creator/password/set', { token, password });

// Signed-in creator
export const fetchDashboard = () => data(request<{ data: Dashboard }>('GET', '/api/creator/me/dashboard'));
export const fetchProfile = () => data(request<{ data: Profile }>('GET', '/api/creator/me/profile'));
export const updateProfile = (patch: Pick<Profile, 'name' | 'country' | 'contactMethod' | 'contactValue'>) => data(request<{ data: Profile }>('PATCH', '/api/creator/me/profile', patch));
export const changePassword = (currentPassword: string, newPassword: string) => request<LoginResult>('POST', '/api/creator/me/password', { currentPassword, newPassword });
export const savePayoutMethod = (method: PayoutMethod, currentPassword: string) => data(request<{ data: Profile }>('PUT', '/api/creator/me/payout-method', { ...method, currentPassword }));
/** Always the whole ready balance in one currency. `amount` is what the creator saw, so the backend can refuse if it changed. */
export const requestWithdrawal = (currency: string, amount: number) => request('POST', '/api/creator/me/withdrawals', { currency, amount });

// Super admin
export const fetchApplications = (f: ApplicationFilters) => data(request<{ data: Page<Application> & { newCount: number; withdrawalCount?: number } }>('GET', `/api/admin/creator-applications?${new URLSearchParams(Object.entries(f).map(([k, v]) => [k, String(v)]))}`));
export const acceptApplication = (appId: string, input: { code: string; discountPercent: number; terms: Terms }) => data(request<{ data: Invite }>('POST', `/api/admin/creator-applications/${id(appId)}/accept`, input));
export const rejectApplication = (appId: string, sendEmail: boolean) => request('POST', `/api/admin/creator-applications/${id(appId)}/reject`, { sendEmail });
export const saveAdminNote = (appId: string, adminNote: string) => request('PATCH', `/api/admin/creator-applications/${id(appId)}`, { adminNote });
export const fetchCreators = () => data(request<{ data: AdminCreator[] }>('GET', '/api/admin/creators'));
export const updateCreator = (creatorId: string, patch: { terms?: Terms; isActive?: boolean }) => data(request<{ data: AdminCreator }>('PATCH', `/api/admin/creators/${id(creatorId)}`, patch));
export const renewInvite = (creatorId: string) => data(request<{ data: Invite }>('POST', `/api/admin/creators/${id(creatorId)}/invite`));
export const fetchWithdrawals = () => data(request<{ data: WithdrawalList }>('GET', '/api/admin/creator-withdrawals'));
export const markPaid = (withdrawalId: string, reference: string) => request('POST', `/api/admin/creator-withdrawals/${id(withdrawalId)}/paid`, { reference });
