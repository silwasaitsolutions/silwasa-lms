'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchCurrentUser, logoutUser } from '@/services/auth.service';

export const AUTH_ME_QUERY_KEY = ['auth', 'me'] as const;

export function useAuth() {
  return useQuery({
    queryKey: AUTH_ME_QUERY_KEY,
    queryFn: fetchCurrentUser,
    retry: false,
    staleTime: 60 * 1000,
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: logoutUser,
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: AUTH_ME_QUERY_KEY });
    },
  });
}
