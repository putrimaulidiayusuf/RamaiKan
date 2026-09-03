import apiClient from './client';
import type {
  ApiResponse,
  PaginatedResponse,
  FavoriteItem,
  ToggleFavoriteResponse,
} from '../types';

export const favoriteService = {
  toggleFavorite: async (eventId: string): Promise<ToggleFavoriteResponse> => {
    const response = await apiClient.post<ApiResponse<ToggleFavoriteResponse>>('/favorites/toggle', {
      eventId,
    });
    return response.data.data;
  },

  listFavorites: async (page = 1, limit = 20): Promise<PaginatedResponse<FavoriteItem>> => {
    const response = await apiClient.get<PaginatedResponse<FavoriteItem>>('/favorites', {
      params: { page, limit },
    });
    return response.data;
  },

  listFavoriteIds: async (): Promise<string[]> => {
    const response = await apiClient.get<ApiResponse<string[]>>('/favorites/ids');
    return response.data.data || [];
  },

  removeFavorite: async (eventId: string): Promise<ToggleFavoriteResponse> => {
    const response = await apiClient.delete<ApiResponse<ToggleFavoriteResponse>>(`/favorites/${eventId}`);
    return response.data.data;
  },
};

export default favoriteService;
