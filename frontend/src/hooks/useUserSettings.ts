import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import userService from '../api/userService';
import type { UpdateSettingsPayload, ChangePasswordPayload } from '../types';

export const useUserSettings = () =>
  useQuery({
    queryKey: ['user-settings'],
    queryFn: () => userService.getSettings(),
  });

export const useUpdateUserSettings = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateSettingsPayload) => userService.updateSettings(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user-settings'] });
      queryClient.invalidateQueries({ queryKey: ['auth-me'] });
    },
  });
};

export const useChangePassword = () => {
  return useMutation({
    mutationFn: (payload: ChangePasswordPayload) => userService.changePassword(payload),
  });
};

export const useVerifyAccessCode = () => {
  return useMutation({
    mutationFn: (accessCode: string) => userService.verifyAccessCode(accessCode),
  });
};

export const useVerifyPassword = () => {
  return useMutation({
    mutationFn: (password: string) => userService.verifyPassword(password),
  });
};
