import { create } from 'zustand';
import type { Transaction } from '../types/finance';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant?: 'default' | 'success' | 'error' | 'warning';
}

interface UIState {
  isOnline: boolean;
  setOnline: (val: boolean) => void;
  isTransactionModalOpen: boolean;
  editingTransaction: Transaction | null;
  defaultTxType: 'income' | 'expense' | 'transfer';
  openTransactionModal: (opts?: {
    tx?: Transaction | null;
    defaultType?: 'income' | 'expense' | 'transfer';
  }) => void;
  closeTransactionModal: () => void;
  isAIDrawerOpen: boolean;
  setAIDrawerOpen: (open: boolean) => void;
  toasts: ToastMessage[];
  addToast: (toast: Omit<ToastMessage, 'id'>) => void;
  removeToast: (id: string) => void;
}

export const useUIStore = create<UIState>((set) => ({
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  setOnline: (val) => set({ isOnline: val }),
  isTransactionModalOpen: false,
  editingTransaction: null,
  defaultTxType: 'expense',
  openTransactionModal: (opts) =>
    set({
      isTransactionModalOpen: true,
      editingTransaction: opts?.tx ?? null,
      defaultTxType: opts?.defaultType ?? opts?.tx?.type ?? 'expense',
    }),
  closeTransactionModal: () =>
    set({
      isTransactionModalOpen: false,
      editingTransaction: null,
    }),
  isAIDrawerOpen: false,
  setAIDrawerOpen: (open) => set({ isAIDrawerOpen: open }),
  toasts: [],
  addToast: (toast) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((s) => ({ toasts: [...s.toasts, { ...toast, id }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 4500);
  },
  removeToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
