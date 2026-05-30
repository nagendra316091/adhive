import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User } from '@/types';
import { api } from '@/lib/api';
import { initSocket, disconnectSocket } from '@/lib/socket';

interface AuthState {
  user: User | null;
  token: string | null;
  loading: boolean;
  setSession: (token: string, user: User) => void;
  logout: () => void;
  hydrateMe: () => Promise<void>;
}

export const useAuth = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      loading: false,
      setSession: (token, user) => {
        if (typeof window !== 'undefined') {
          localStorage.setItem('adhive_token', token);
          initSocket(token);
        }
        set({ token, user });
      },
      logout: () => {
        if (typeof window !== 'undefined') {
          localStorage.removeItem('adhive_token');
          disconnectSocket();
        }
        set({ user: null, token: null });
      },
      hydrateMe: async () => {
        if (!get().token) return;
        set({ loading: true });
        try {
          const { data } = await api.get('/auth/me');
          set({ user: data.user });
          // Establish socket on app load if we have a valid session
          if (typeof window !== 'undefined') {
            const t = get().token;
            if (t) initSocket(t);
          }
        } catch {
          set({ user: null, token: null });
          if (typeof window !== 'undefined') {
            localStorage.removeItem('adhive_token');
            disconnectSocket();
          }
        } finally {
          set({ loading: false });
        }
      },
    }),
    { name: 'adhive_auth', partialize: (s) => ({ token: s.token, user: s.user }) }
  )
);
