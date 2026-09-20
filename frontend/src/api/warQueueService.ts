import apiClient from './client';

export interface WarQueueStatus {
  queueId: string;
  status: 'WAITING' | 'ACTIVE' | 'COMPLETED' | 'EXPIRED' | 'CANCELLED';
  queuePosition: number;
  totalWaiting: number;
  remainingSeconds: number;
  estimatedWaitSeconds: number;
  sessionExpiresAt?: string;
  activeUserRemainingSeconds: number;
  clientLatencyMs: number;
  serverTimestamp: number;
}

export const warQueueService = {
  enterQueue: async (holdId: string, clientTimestamp: number = Date.now()): Promise<WarQueueStatus> => {
    const res = await apiClient.post('/tickets/war-queue/enter', {
      holdId,
      clientTimestamp,
    });
    return res.data.data;
  },

  getQueueStatus: async (holdId: string): Promise<WarQueueStatus> => {
    const res = await apiClient.get(`/tickets/war-queue/status?holdId=${encodeURIComponent(holdId)}`);
    return res.data.data;
  },

  leaveQueue: async (holdId: string): Promise<{ success: boolean }> => {
    const res = await apiClient.post('/tickets/war-queue/leave', { holdId });
    return res.data;
  },

  completeQueue: async (holdId: string, orderId?: string): Promise<{ success: boolean }> => {
    const res = await apiClient.post('/tickets/war-queue/leave', { holdId, orderId });
    return res.data;
  },
};
