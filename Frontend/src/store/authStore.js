import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { authApi } from '../api';

export const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isLoading: false,

      login: async (credentials) => {
        set({ isLoading: true });
        try {
          const { data } = await authApi.login(credentials);
          if (data.requires_2fa) {
            localStorage.setItem('token', data.temp_token);
            set({ token: data.temp_token, isLoading: false });
            return data;
          }
          localStorage.setItem('token', data.token);
          set({ token: data.token, user: data.user, isLoading: false });
          return data;
        } catch (err) {
          set({ isLoading: false });
          throw err;
        }
      },

      complete2fa: (data) => {
        localStorage.setItem('token', data.token);
        set({ token: data.token, user: data.user });
      },

      logout: async () => {
        try { await authApi.logout(); } catch {}
        localStorage.removeItem('token');
        set({ user: null, token: null });
      },

      fetchMe: async () => {
        try {
          const { data } = await authApi.me();
          set({ user: data });
        } catch {
          get().logout();
        }
      },

      isSuperAdmin: () => get().user?.system_role === 'super_admin',
      hasPermission: (perm) => {
        const u = get().user;
        if (!u) return false;
        if (u.system_role === 'super_admin') return true;
        return Boolean(u.permissions?.includes(perm));
      },
      hasRole: (role) => get().user?.roles?.includes(role),
    }),
    { name: 'auth-store', partialize: (s) => ({ token: s.token, user: s.user }) }
  )
);
