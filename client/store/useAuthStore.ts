import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

export interface User {
  id: string;
  email: string;
  full_name: string;
  avatar_url?: string;
  language: string;
  role: string;
}

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, full_name?: string) => Promise<void>;
  logout: () => void;
  updateProfile: (data: Partial<User>) => void;
  fetchUser: () => Promise<void>;
  forgotPassword: (email: string) => Promise<{ msg: string, dev_token?: string }>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isAuthenticated: false,

      login: async (email, password) => {
        const response = await fetch(`${API_URL}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        
        if (!response.ok) {
          const errorData = await response.json().catch(() => null);
          throw new Error(errorData?.detail || 'Қате email немесе құпиясөз');
        }

        const data = await response.json();
        set({ token: data.access_token, isAuthenticated: true });
        await get().fetchUser();
      },

      register: async (email, password, full_name) => {
        const response = await fetch(`${API_URL}/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password, full_name }),
        });
        
        if (!response.ok) {
          const errorData = await response.json().catch(() => null);
          throw new Error(errorData?.detail || 'Тіркелу кезінде қате кетті');
        }
        
        // Auto login after register
        await get().login(email, password);
      },

      logout: () => set({ user: null, token: null, isAuthenticated: false }),

      updateProfile: (data) => set((state) => ({
        user: state.user ? { ...state.user, ...data } : null
      })),

      fetchUser: async () => {
        const token = get().token;
        if (!token) return;

        try {
          const response = await fetch(`${API_URL}/auth/me`, {
            headers: { 'Authorization': `Bearer ${token}` }
          });
          if (response.ok) {
            const userData = await response.json();
            set({ 
              user: {
                id: userData.id.toString(),
                email: userData.email,
                full_name: userData.full_name || userData.email.split('@')[0],
                language: 'kk',
                role: userData.is_superuser ? 'admin' : 'user'
              },
              isAuthenticated: true 
            });
            // Trigger cloud sync
            const { useHistoryStore } = await import('./historyStore');
            await useHistoryStore.getState().syncOfflineRecords();
          } else {
            get().logout();
          }
        } catch (e) {
          console.error("Failed to fetch user", e);
        }
      },

      forgotPassword: async (email: string) => {
        const response = await fetch(`${API_URL}/auth/forgot-password`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email }),
        });
        if (!response.ok) {
          throw new Error("Хат жіберу кезінде қате кетті");
        }
        return await response.json();
      }
    }),
    {
      name: 'auth-storage',
      storage: createJSONStorage(() => localStorage),
    }
  )
);
