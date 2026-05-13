import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { CartItem, CustomerSession } from './types';

type AppState = {
  cart: CartItem[];
  session: CustomerSession | null;
  addCartItem: (item: CartItem) => void;
  clearCart: () => void;
  removeCartItem: (localId: string) => void;
  setSession: (session: CustomerSession | null) => void;
};

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      cart: [],
      session: null,
      addCartItem: (item) => set((state) => ({ cart: [...state.cart, item] })),
      clearCart: () => set({ cart: [] }),
      removeCartItem: (localId) =>
        set((state) => ({ cart: state.cart.filter((item) => item.localId !== localId) })),
      setSession: (session) => set({ session }),
    }),
    {
      name: 'laundry-user-web-state',
      partialize: (state) => ({ cart: state.cart, session: state.session }),
    },
  ),
);
