import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false, // Mencegah lag/freeze saat klik input atau ganti window
      refetchOnMount: false,       // Menggunakan cache data yang sudah ada, tidak refetch agresif setiap mount
      refetchOnReconnect: true,
      retry: 1,
      staleTime: 1000 * 30,        // Cache segar selama 30 detik
      gcTime: 1000 * 60 * 5,       // Data di-cache di memori selama 5 menit
    },
  },
});

export default queryClient;

