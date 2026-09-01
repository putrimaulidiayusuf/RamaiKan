import apiClient from './client';
import type {
  ApiResponse,
  PaginatedResponse,
  OrganizerWithStats,
  SubmitRatingPayload,
  RatingEligibility,
  OrganizerRatingItem,
} from '../types';

export const organizerRatingService = {
  // List all active organizers with statistics
  listOrganizers: async (page = 1, limit = 20) => {
    const response = await apiClient.get<PaginatedResponse<OrganizerWithStats>>('/organizers', {
      params: { page, limit },
    });
    return response.data;
  },

  // Get single organizer profile with stats and 3 pinned reviews
  getOrganizerProfile: async (organizerId: string) => {
    const response = await apiClient.get<ApiResponse<OrganizerWithStats>>(`/organizers/${organizerId}`);
    return response.data.data;
  },

  // Submit rating and review for organizer (visitor only, 1-7 days post event)
  submitRating: async (organizerId: string, payload: SubmitRatingPayload) => {
    const response = await apiClient.post<ApiResponse<OrganizerRatingItem>>(`/organizers/${organizerId}/ratings`, payload);
    return response.data.data;
  },

  // Check visitor rating eligibility
  checkEligibility: async (organizerId: string, eventId: string) => {
    const response = await apiClient.get<ApiResponse<RatingEligibility>>(`/organizers/${organizerId}/rating-eligibility`, {
      params: { eventId },
    });
    return response.data.data;
  },

  // Toggle review pin status (organizer only)
  togglePinReview: async (ratingId: string, isPinned: boolean) => {
    const response = await apiClient.patch<ApiResponse<{ ratingId: string; isPinned: boolean }>>(`/organizer/ratings/${ratingId}/pin`, {
      isPinned,
    });
    return response.data.data;
  },
};

export default organizerRatingService;
