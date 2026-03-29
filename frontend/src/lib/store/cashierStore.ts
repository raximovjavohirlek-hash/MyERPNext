import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { isAxiosError } from 'axios';
import { api } from '../api';
import { useBranchStore } from './branchStore';

export interface Cashier {
    id: string;
    username: string;
    name: string;
    password: string; // Note: In production, use hashed passwords
    role: 'Cashier' | 'Manager';
    branchId: string;
    status: 'Active' | 'Suspended';
    createdAt: string;
}

interface CashierSession {
    cashierId: string;
    username: string;
    name: string;
    loginTime: string;
    pausedTime?: string;
}

interface CashierState {
    // Cashier accounts (stored in admin)
    cashiers: Cashier[];

    // Current session
    currentSession: CashierSession | null;
    token: string | null;
    isLoggedIn: boolean;
    isSessionPaused: boolean;
    loginAttempts: number;

    // Actions
    addCashier: (cashier: Omit<Cashier, 'id' | 'createdAt'>) => Promise<{ success: boolean; message: string; id?: string }>;
    editCashier: (id: string, updated: Partial<Cashier>) => Promise<{ success: boolean; message: string }>;
    deleteCashier: (id: string) => Promise<{ success: boolean; message: string }>;
    getCashiersByBranch: (branchId?: string) => Promise<void>;

    // Session management
    login: (username: string, password: string) => Promise<{ success: boolean; message: string }>;
    logout: () => void;
    validateSession: () => Promise<void>;
    pauseSession: () => void;
    resumeSession: (password: string) => Promise<{ success: boolean; message: string }>;
    resetLoginAttempts: () => void;
    incrementLoginAttempts: () => void;
}

export const useCashierStore = create<CashierState>()(
    persist(
        (set, get) => ({
            // Do not ship demo credentials. Cashiers should be managed via backend (Admin → Staff).
            cashiers: [],
            currentSession: null,
            token: null,
            isLoggedIn: false,
            isSessionPaused: false,
            loginAttempts: 0,

            addCashier: async (cashier) => {
                try {
                    const response = await api.post('/users', {
                        name: cashier.name,
                        username: cashier.username,
                        password: cashier.password,
                        role: cashier.role.toUpperCase(),
                        branch_id: cashier.branchId
                    });

                    if (response.data.status === 'success') {
                        // Refresh list
                        get().getCashiersByBranch();
                        return { success: true, message: "Kassir saqlandi", id: response.data.data.id };
                    }
                    return { success: false, message: 'Xatolik yuz berdi' };
                } catch (error: unknown) {
                    const msg = isAxiosError(error)
                        ? (error.response?.data as { message?: string } | undefined)?.message
                        : undefined;
                    return { success: false, message: msg || 'Tarmoq xatosi' };
                }
            },

            editCashier: async (id, updated) => {
                try {
                    const payload: Record<string, unknown> = {};
                    if (updated.name !== undefined) payload.name = updated.name;
                    if (updated.username !== undefined) payload.username = updated.username;
                    if (updated.role !== undefined) payload.role = updated.role.toUpperCase();
                    if (updated.branchId !== undefined) payload.branch_id = updated.branchId;
                    if (updated.status !== undefined) payload.is_active = updated.status === 'Active';
                    if (updated.password) {
                        payload.password = updated.password;
                    }

                    const response = await api.put(`/users/${id}`, payload);

                    if (response.data.status === 'success') {
                        get().getCashiersByBranch();
                        return { success: true, message: "Yangilandi" };
                    }
                    return { success: false, message: 'Xatolik yuz berdi' };
                } catch (error: unknown) {
                    const msg = isAxiosError(error)
                        ? (error.response?.data as { message?: string } | undefined)?.message
                        : undefined;
                    return { success: false, message: msg || 'Tarmoq xatosi' };
                }
            },

            deleteCashier: async (id) => {
                try {
                    const response = await api.delete(`/users/${id}`);
                    if (response.data.status === 'success') {
                        get().getCashiersByBranch();
                        return { success: true, message: "O'chirildi" };
                    }
                    return { success: false, message: 'Xatolik yuz berdi' };
                } catch (error: unknown) {
                    const msg = isAxiosError(error)
                        ? (error.response?.data as { message?: string } | undefined)?.message
                        : undefined;
                    return { success: false, message: msg || "Ochirishda xatolik (Buyurtmalari bo'lishi mumkin)" };
                }
            },

            getCashiersByBranch: async (branchId) => {
                const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
                if (!token) return;

                try {
                    const url = branchId ? `/users?branch_id=${branchId}` : `/users`;
                    const response = await api.get(url);
                    if (response.data.status === 'success') {
                        interface ApiUserRow {
                            id: string;
                            username: string;
                            name: string;
                            role: string;
                            branch_id?: string;
                            branch?: { code?: string };
                            is_active: boolean;
                            created_at: string;
                        }
                        const mapped: Cashier[] = (response.data.data as ApiUserRow[]).map((u) => ({
                            id: u.id,
                            username: u.username,
                            name: u.name,
                            // Passwords are never returned by API. Keep empty to avoid persisting secrets.
                            password: '',
                            role: u.role === 'MANAGER' || u.role === 'ADMIN' ? 'Manager' : 'Cashier',
                            branchId: u.branch_id || u.branch?.code || '',
                            status: u.is_active ? 'Active' : 'Suspended',
                            createdAt: u.created_at
                        }));
                        set({ cashiers: mapped });
                    }
                } catch (error) {
                    console.warn("getCashiersByBranch error:", error);
                }
            },

            login: async (username, password) => {
                const { loginAttempts } = get();

                // Max 5 login attempts
                if (loginAttempts >= 5) {
                    return { success: false, message: 'Too many failed attempts. Please try again later.' };
                }

                try {
                    const response = await api.post('/auth/login', { username, password });

                    if (response.data.status === 'success') {
                        const { id, name, username: uName, token, branchId } = response.data.data as {
                            id: string;
                            name: string;
                            username: string;
                            token: string;
                            branchId?: string;
                        };

                        // Save token to localStorage for the interceptor
                        if (typeof window !== 'undefined') {
                            localStorage.setItem('token', token);
                        }

                        const session: CashierSession = {
                            cashierId: id,
                            username: uName,
                            name: name,
                            loginTime: new Date().toISOString(),
                        };

                        set({
                            token: token,
                            currentSession: session,
                            isLoggedIn: true,
                            isSessionPaused: false,
                            loginAttempts: 0,
                        });

                        // Keep POS branch aligned with the logged-in user's branch (prevents 403 on checkout).
                        if (branchId) {
                            useBranchStore.getState().setCurrentBranch(String(branchId));
                        }

                        return { success: true, message: 'Tizimga muvaffaqiyatli kirdingiz.' };
                    }
                    return { success: false, message: 'Xatolik yuz berdi.' };
                } catch (error: unknown) {
                    set((state) => ({ loginAttempts: state.loginAttempts + 1 }));
                    const errorMsg = isAxiosError(error)
                        ? (error.response?.data as { message?: string } | undefined)?.message
                        : undefined;
                    return { success: false, message: errorMsg || 'Login yoki parol xato.' };
                }
            },

            logout: () => {
                if (typeof window !== 'undefined') {
                    localStorage.removeItem('token');
                    localStorage.removeItem('cashier-storage');
                }
                set({
                    token: null,
                    currentSession: null,
                    isLoggedIn: false,
                    isSessionPaused: false,
                    loginAttempts: 0,
                });
            },

            validateSession: async () => {
                const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
                if (!token) return;
                try {
                    await api.get('/auth/me');
                    // Token is valid — do nothing
                } catch (error: unknown) {
                    if (isAxiosError(error) && error.response?.status === 401) {
                        // Token expired or invalid — force logout
                        console.warn('Session token invalid, forcing logout...');
                        if (typeof window !== 'undefined') {
                            localStorage.removeItem('token');
                            localStorage.removeItem('cashier-storage');
                        }
                        set({
                            token: null,
                            currentSession: null,
                            isLoggedIn: false,
                            isSessionPaused: false,
                            loginAttempts: 0,
                        });
                    }
                }
            },

            pauseSession: () => set((state) => {
                if (state.currentSession) {
                    return {
                        isSessionPaused: true,
                        currentSession: {
                            ...state.currentSession,
                            pausedTime: new Date().toISOString(),
                        },
                    };
                }
                return state;
            }),

            resumeSession: async (password) => {
                const { currentSession, cashiers } = get();

                if (!currentSession) {
                    return { success: false, message: 'No active session.' };
                }

                try {
                    const response = await api.post('/auth/login', {
                        username: currentSession.username,
                        password,
                    });
                    if (response.data.status === 'success') {
                        const data = response.data.data as { token?: string };
                        const token = data?.token;
                        if (token && typeof window !== 'undefined') {
                            localStorage.setItem('token', token);
                        }
                        set((state) => ({
                            isSessionPaused: false,
                            token: token ?? state.token,
                            currentSession: state.currentSession
                                ? { ...state.currentSession, pausedTime: undefined }
                                : null,
                            loginAttempts: 0,
                        }));
                        return { success: true, message: 'Session resumed.' };
                    }
                } catch {
                    /* fall through to offline / demo cashier list */
                }

                const cashier = cashiers.find((c) => c.id === currentSession.cashierId);
                if (!cashier) {
                    return { success: false, message: 'Cashier not found.' };
                }
                const fromApi = !cashier.password || cashier.password.startsWith('$2');
                if (fromApi) {
                    return {
                        success: false,
                        message: 'Parolni tekshirish uchun serverga ulanib bo‘lmadi. Qayta kiring.',
                    };
                }
                if (cashier.password !== password) {
                    return { success: false, message: 'Invalid password.' };
                }

                set({
                    isSessionPaused: false,
                    currentSession: {
                        ...currentSession,
                        pausedTime: undefined,
                    },
                });

                return { success: true, message: 'Session resumed.' };
            },

            resetLoginAttempts: () => set({ loginAttempts: 0 }),

            incrementLoginAttempts: () => set((state) => ({
                loginAttempts: state.loginAttempts + 1
            })),
        }),
        {
            name: 'cashier-storage',
            version: 2,
            // Persist only session-related data. Never persist cashier lists (may contain sensitive fields).
            partialize: (state) => ({
                currentSession: state.currentSession,
                token: state.token,
                isLoggedIn: state.isLoggedIn,
                isSessionPaused: state.isSessionPaused,
                loginAttempts: state.loginAttempts,
            }),
            migrate: (persistedState) => {
                // Drop any previously persisted cashier list / passwords from older versions.
                if (!persistedState || typeof persistedState !== 'object') return persistedState;
                const rest = { ...(persistedState as Record<string, unknown>) };
                delete rest.cashiers;
                return rest;
            },
            onRehydrateStorage: () => (state) => {
                if (state?.token && typeof window !== 'undefined') {
                    localStorage.setItem('token', state.token);
                    // Validate the restored token asynchronously
                    setTimeout(() => {
                        useCashierStore.getState().validateSession();
                    }, 500);
                }
            }
        }
    )
);
