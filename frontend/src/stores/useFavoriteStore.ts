import { create } from 'zustand';
import favoriteService from '../api/favoriteService';

interface FavoriteState {
  favoriteIds: string[];
  isLoading: boolean;
  isInitialized: boolean;
  toastMessage: string | null;

  isFavorited: (eventId: string) => boolean;
  fetchFavoriteIds: () => Promise<void>;
  toggleFavorite: (eventId: string, isAuthenticated: boolean) => Promise<{ success: boolean; isFavorited: boolean; message: string }>;
  removeFavorite: (eventId: string) => Promise<void>;
  clearToast: () => void;
  reset: () => void;
}

export const useFavoriteStore = create<FavoriteState>((set, get) => ({
  favoriteIds: [],
  isLoading: false,
  isInitialized: false,
  toastMessage: null,

  isFavorited: (eventId: string) => {
    return get().favoriteIds.includes(eventId);
  },

  clearToast: () => set({ toastMessage: null }),

  reset: () => set({ favoriteIds: [], isInitialized: false, isLoading: false, toastMessage: null }),

  fetchFavoriteIds: async () => {
    const token = localStorage.getItem('token');
    if (!token) {
      set({ favoriteIds: [], isInitialized: true });
      return;
    }

    try {
      set({ isLoading: true });
      const ids = await favoriteService.listFavoriteIds();
      set({ favoriteIds: ids, isInitialized: true, isLoading: false });
    } catch {
      set({ isLoading: false, isInitialized: true });
    }
  },

  toggleFavorite: async (eventId: string, isAuthenticated: boolean) => {
    if (!isAuthenticated) {
      const msg = 'Silakan masuk / login terlebih dahulu untuk menyimpan acara ke Favorit & Wishlist!';
      set({ toastMessage: msg });
      return { success: false, isFavorited: false, message: msg };
    }

    const currentIds = get().favoriteIds;
    const isCurrentlyFavorited = currentIds.includes(eventId);
    const optimisticIds = isCurrentlyFavorited
      ? currentIds.filter((id) => id !== eventId)
      : [...currentIds, eventId];

    // Optimistic update
    set({ favoriteIds: optimisticIds });

    try {
      const res = await favoriteService.toggleFavorite(eventId);
      // Ensure sync with server response
      if (res.isFavorited) {
        if (!get().favoriteIds.includes(eventId)) {
          set({ favoriteIds: [...get().favoriteIds, eventId] });
        }
      } else {
        set({ favoriteIds: get().favoriteIds.filter((id) => id !== eventId) });
      }

      set({ toastMessage: res.message });
      return { success: true, isFavorited: res.isFavorited, message: res.message };
    } catch {
      // Rollback
      set({ favoriteIds: currentIds, toastMessage: 'Gagal mengubah status favorit. Silakan coba lagi.' });
      return { success: false, isFavorited: isCurrentlyFavorited, message: 'Gagal mengubah status favorit.' };
    }
  },

  removeFavorite: async (eventId: string) => {
    const currentIds = get().favoriteIds;
    set({ favoriteIds: currentIds.filter((id) => id !== eventId) });

    try {
      await favoriteService.removeFavorite(eventId);
      set({ toastMessage: 'Acara dihapus dari Wishlist' });
    } catch {
      set({ favoriteIds: currentIds, toastMessage: 'Gagal menghapus acara dari Wishlist' });
    }
  },
}));

export default useFavoriteStore;
