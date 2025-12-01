import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface User {
  id: string;
  email: string;
  name: string;
  household_id?: string;
}

interface AuthState {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  setUser: (user: User | null) => void;
  setToken: (token: string | null) => Promise<void>;
  logout: () => Promise<void>;
  loadToken: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  isLoading: true,
  
  setUser: (user) => set({ user }),
  
  setToken: async (token) => {
    if (token) {
      await AsyncStorage.setItem('token', token);
    } else {
      await AsyncStorage.removeItem('token');
    }
    set({ token });
  },
  
  logout: async () => {
    await AsyncStorage.removeItem('token');
    set({ user: null, token: null });
  },
  
  loadToken: async () => {
    try {
      const token = await AsyncStorage.getItem('token');
      set({ token, isLoading: false });
    } catch (error) {
      console.error('Error loading token:', error);
      set({ isLoading: false });
    }
  },
}));
