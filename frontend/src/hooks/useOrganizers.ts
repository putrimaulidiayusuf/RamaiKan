import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import organizerRatingService from '../api/organizerRatingService';
import type { SubmitRatingPayload } from '../types';

export const useOrganizers = (page = 1, limit = 20) => {
  return useQuery({
    queryKey: ['organizers', page, limit],
    queryFn: () => organizerRatingService.listOrganizers(page, limit),
  });
};

export const useOrganizerProfile = (organizerId: string) => {
  return useQuery({
    queryKey: ['organizer-profile', organizerId],
    queryFn: () => organizerRatingService.getOrganizerProfile(organizerId),
    enabled: !!organizerId,
  });
};

export const useRatingEligibility = (organizerId: string, eventId: string) => {
  return useQuery({
    queryKey: ['rating-eligibility', organizerId, eventId],
    queryFn: () => organizerRatingService.checkEligibility(organizerId, eventId),
    enabled: !!organizerId && !!eventId,
  });
};

export const useSubmitOrganizerRating = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ organizerId, payload }: { organizerId: string; payload: SubmitRatingPayload }) =>
      organizerRatingService.submitRating(organizerId, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['organizer-profile', variables.organizerId] });
      queryClient.invalidateQueries({ queryKey: ['organizers'] });
      queryClient.invalidateQueries({ queryKey: ['rating-eligibility'] });
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
    },
  });
};

export const useTogglePinReview = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ ratingId, isPinned }: { ratingId: string; isPinned: boolean }) =>
      organizerRatingService.togglePinReview(ratingId, isPinned),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organizer-profile'] });
    },
  });
};
