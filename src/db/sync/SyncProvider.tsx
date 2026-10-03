import { useQueryClient } from '@tanstack/react-query';
import * as Network from 'expo-network';
import { type ReactNode, useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { create } from 'zustand';

import { ensureUserId, supabase } from '../../lib/supabase';
import { useDb } from '../DbProvider';
import { qk } from '../queries';
import { pendingChangeCount } from '../records';
import { runSync } from './engine';
import { supabaseRemote } from './supabaseRemote';

export type SyncStatus = 'disabled' | 'offline' | 'idle' | 'syncing' | 'error';

type SyncState = {
  status: SyncStatus;
  pending: number;
  lastSyncedAt: string | null;
  lastError: string | null;
  userId: string | null;
  /** Ask for a sync soon (debounced). Safe to call after every local write. */
  request: () => void;
};

export const useSyncStore = create<SyncState>(() => ({
  status: supabase ? 'idle' : 'disabled',
  pending: 0,
  lastSyncedAt: null,
  lastError: null,
  userId: null,
  request: () => undefined,
}));

const DEBOUNCE_MS = 1500;
const RETRY_MS = 60_000;

/**
 * Runs the sync engine: on start, when the network comes back, when the app
 * returns to the foreground, shortly after local writes, and every minute
 * while there are unsynced changes. The app never waits on it.
 */
export function SyncProvider({ children }: { children: ReactNode }) {
  const db = useDb();
  const queryClient = useQueryClient();
  const running = useRef(false);
  const again = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const sync = useCallback(async () => {
    const pending = await pendingChangeCount(db);
    useSyncStore.setState({ pending });
    if (!supabase) return;
    if (running.current) {
      again.current = true;
      return;
    }
    const net = await Network.getNetworkStateAsync();
    if (net.isInternetReachable === false || net.isConnected === false) {
      useSyncStore.setState({ status: 'offline' });
      return;
    }

    running.current = true;
    useSyncStore.setState({ status: 'syncing' });
    try {
      const userId = await ensureUserId(supabase);
      if (!userId) {
        useSyncStore.setState({ status: 'error', lastError: 'sign-in failed' });
        return;
      }
      const result = await runSync(db, supabaseRemote(supabase), userId);
      const left = await pendingChangeCount(db);
      if (result.ok) {
        useSyncStore.setState({
          status: 'idle',
          userId,
          pending: left,
          lastError: null,
          lastSyncedAt: new Date().toISOString(),
        });
        if (result.pulled > 0) await queryClient.invalidateQueries({ queryKey: qk.user });
        if (result.contentUpdated) await queryClient.invalidateQueries({ queryKey: qk.content });
      } else {
        console.warn('Sync failed', result.error);
        useSyncStore.setState({ status: 'error', userId, pending: left, lastError: result.error });
      }
    } finally {
      running.current = false;
      if (again.current) {
        again.current = false;
        void sync();
      }
    }
  }, [db, queryClient]);

  useEffect(() => {
    const request = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void sync(), DEBOUNCE_MS);
    };
    useSyncStore.setState({ request });
    void sync();

    const net = Network.addNetworkStateListener((s) => {
      if (s.isConnected && s.isInternetReachable !== false) request();
      else useSyncStore.setState({ status: supabase ? 'offline' : 'disabled' });
    });
    const app = AppState.addEventListener('change', (state) => {
      if (state === 'active') request();
    });
    const retry = setInterval(() => {
      if (useSyncStore.getState().pending > 0) void sync();
    }, RETRY_MS);

    // Any local write to user data (they all invalidate qk.user) schedules a sync.
    const unsubscribe = queryClient.getMutationCache().subscribe((event) => {
      if (event.type === 'updated' && event.mutation.state.status === 'success') request();
    });

    return () => {
      net.remove();
      app.remove();
      clearInterval(retry);
      unsubscribe();
      if (timer.current) clearTimeout(timer.current);
    };
  }, [sync, queryClient]);

  return children;
}
