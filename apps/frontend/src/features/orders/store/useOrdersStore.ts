import { useCallback, useEffect, useState } from 'react';
import type { Order } from '@/types';
import { INITIAL_ORDERS } from '@/data/mockData';
import { loadStoredData, saveStoredData } from '@/lib/supabase';
import { apiRequest } from '@/shared/services/apiClient';

export function useOrdersStore(isAuthenticated: boolean = false) {
  const [orders, setOrders] = useState<Order[]>(() =>
    loadStoredData('ORDERS', isAuthenticated ? [] : INITIAL_ORDERS)
  );
  const [isOrdersLoading, setIsOrdersLoading] = useState(false);

  useEffect(() => {
    saveStoredData('ORDERS', orders);
  }, [orders]);

  const refreshOrders = useCallback(async (signal?: AbortSignal) => {
    if (!isAuthenticated) {
      setIsOrdersLoading(false);
      return;
    }
    setIsOrdersLoading(true);
    try {
      const payload = await apiRequest<{ orders?: Order[] }>('/api/orders', {
        requireAuth: true,
        signal,
      });
      if (!signal?.aborted && Array.isArray(payload?.orders)) {
        setOrders(payload.orders);
      }
    } catch {
      // Keep local/cached orders when offline or token unavailable
    } finally {
      if (!signal?.aborted) {
        setIsOrdersLoading(false);
      }
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) {
      setIsOrdersLoading(false);
      return;
    }
    const controller = new AbortController();
    void refreshOrders(controller.signal);
    return () => controller.abort();
  }, [isAuthenticated, refreshOrders]);

  const addOrder = useCallback((order: Order) => {
    setOrders((current) => [
      order,
      ...current.filter((existing) => existing.id !== order.id),
    ]);
  }, []);

  const updateOrder = useCallback((updatedOrder: Order) => {
    setOrders((current) =>
      current.map((order) => (order.id === updatedOrder.id ? updatedOrder : order))
    );
  }, []);

  return { orders, isOrdersLoading, refreshOrders, addOrder, updateOrder };
}
