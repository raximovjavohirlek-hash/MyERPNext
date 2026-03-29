import axios, { AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';

export const api = axios.create({
    baseURL: API_URL,
    headers: {
        'Content-Type': 'application/json',
    },
});

function setAuthHeader(config: InternalAxiosRequestConfig, token: string) {
    const headers = AxiosHeaders.from(config.headers ?? {});
    headers.set('Authorization', `Bearer ${token}`);
    config.headers = headers;
}

/**
 * Retrieve the JWT token.
 * Priority: localStorage['token'] → Zustand cashier-storage persist fallback
 */
function getToken(): string | null {
    if (typeof window === 'undefined') return null;

    // Primary: direct token key (set by cashierStore.login)
    const direct = localStorage.getItem('token');
    if (direct) return direct;

    // Fallback: read from Zustand persist storage in case onRehydrateStorage
    // hadn't run yet, or the direct key was cleared by a previous 401 wipe.
    try {
        const raw = localStorage.getItem('cashier-storage');
        if (raw) {
            const parsed = JSON.parse(raw);
            const token: string | undefined = parsed?.state?.token;
            if (token) {
                // Re-sync the direct key so future reads are fast
                localStorage.setItem('token', token);
                return token;
            }
        }
    } catch {
        // JSON parse failure – ignore
    }

    return null;
}

// Request interceptor: attach token
api.interceptors.request.use(
    (config) => {
        const token = getToken();
        if (token) {
            setAuthHeader(config, token);
        }
        return config;
    },
    (error) => Promise.reject(error)
);

// Response interceptor: on 401 log and clear session
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            // 401 is a normal flow (expired token / invalid credentials). Keep it as warn to avoid dev overlay noise.
            console.warn('API Response Interceptor - 401 Unauthorized detected');
            if (typeof window !== 'undefined') {
                // Clear both token keys so stale JWT can't be revived
                localStorage.removeItem('token');
                localStorage.removeItem('cashier-storage');
                // Dispatch a custom event so components/layout can react without circular dep
                window.dispatchEvent(new CustomEvent('auth:logout'));
            }
        }
        return Promise.reject(error);
    }
);

export default api;
