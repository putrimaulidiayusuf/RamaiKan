import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import favoriteService from '../api/favoriteService';
import useFavoriteStore from '../stores/useFavoriteStore';
import useAuthStore from '../stores/useAuthStore';

export const useFavorites = (page = 1, limit = 20) => {
  const { isAuthenticated } = useAuthStore();
  return useQuery({
    queryKey: ['favorites', page, limit],
    queryFn: () => favoriteService.listFavorites(page, limit),
    enabled: isAuthenticated,
  });
};

export const useFavoriteToggle = () => {
  const queryClient = useQueryClient();
  const { isAuthenticated } = useAuthStore();
  const { toggleFavorite } = useFavoriteStore();

  return useMutation({
    mutationFn: async (eventId: string) => {
      return toggleFavorite(eventId, isAuthenticated);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['favorites'] });
    },
  });
};
