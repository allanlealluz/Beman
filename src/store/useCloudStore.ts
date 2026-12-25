import { create } from 'zustand';
import type { Session } from '@supabase/supabase-js';
import {
  mergeAppData,
  sameSyncContent,
} from '../domain/merge';
import {
  localUpdatedAt,
  parseTimestamp,
  remoteUpdatedAt,
  type RemoteState,
} from '../domain/sync';
import type { AppData } from '../domain/types';
import {
  fetchRemoteState,
  saveRemoteState,
} from '../services/cloudState';
import {
  authRedirectUrl,
  googleLoginEnabled,
  isSupabaseConfigured,
  supabase,
} from '../services/supabase';
import { useAppStore } from './useAppStore';

export type CloudStatus =
  | 'disabled'
  | 'loading'
  | 'signed_out'
  | 'syncing'
  | 'synced'
  | 'error';

export interface CloudUser {
  id: string;
  email: string | null;
}

export interface AuthResult {
  ok: boolean;
  message?: string;
  needsConfirmation?: boolean;
}

interface CloudStore {
  status: CloudStatus;
  user: CloudUser | null;
  error: string | null;
  lastSyncedAt: number | null;
  googleEnabled: boolean;
  init: () => void;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signUp: (email: string, password: string) => Promise<AuthResult>;
  signInWithGoogle: () => Promise<AuthResult>;
  signOut: () => Promise<void>;
  syncNow: () => Promise<boolean>;
  clearError: () => void;
}

const PUSH_DEBOUNCE_MS = 1200;
const PULL_INTERVAL_MS = 5 * 60 * 1000;

let initialized = false;
let currentUserId: string | null = null;
let reconciled = false;
let syncing = false;
let lastRemoteTs = 0;
let pushTimer: number | null = null;

function messageFrom(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return 'Não foi possível sincronizar agora.';
}

function friendlyAuthError(message: string): string {
  const normalized = message.toLowerCase();

  if (normalized.includes('invalid login credentials')) {
    return 'E-mail ou senha incorretos.';
  }
  if (normalized.includes('email not confirmed')) {
    return 'Confirme seu e-mail antes de entrar.';
  }
  if (normalized.includes('user already registered')) {
    return 'Já existe uma conta com este e-mail.';
  }
  if (normalized.includes('password should be at least')) {
    return 'A senha precisa ter pelo menos 8 caracteres.';
  }
  if (normalized.includes('unable to validate email')) {
    return 'E-mail inválido.';
  }
  if (normalized.includes('provider is not enabled')) {
    return 'Este provedor de login não está ativado no Supabase.';
  }

  return message;
}

export const useCloudStore = create<CloudStore>()((set, get) => {
  function schedulePush(): void {
    if (!currentUserId || !reconciled) return;
    if (typeof window === 'undefined') return;

    if (pushTimer !== null) window.clearTimeout(pushTimer);
    pushTimer = window.setTimeout(() => {
      pushTimer = null;
      void flushPush();
    }, PUSH_DEBOUNCE_MS);
  }

  function applyLocalMerged(data: AppData, timestamp: number): void {
    const current = useAppStore.getState().data;
    if (!sameSyncContent(current, data)) {
      useAppStore.getState().replaceData(data);
    }
    useAppStore.getState().markSynced(timestamp);
  }

  async function syncWithServer(userId: string): Promise<void> {
    let remote = await fetchRemoteState(userId);
    const maxAttempts = 6;

    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      if (currentUserId !== userId) return;

      const local = useAppStore.getState().data;

      if (!remote) {
        const result = await saveRemoteState(userId, local, 0);
        if (currentUserId !== userId) return;

        const saved: RemoteState = {
          data: result.data,
          updatedAt: result.updatedAt,
          revision: result.revision,
        };

        if (!result.accepted) {
          remote = saved;
          continue;
        }

        const timestamp = parseTimestamp(saved.updatedAt) || Date.now();
        const current = useAppStore.getState().data;
        const mergedAfter = mergeAppData(current, saved.data);

        if (!sameSyncContent(mergedAfter, saved.data)) {
          remote = saved;
          continue;
        }

        lastRemoteTs = Math.max(
          timestamp,
          localUpdatedAt(mergedAfter),
          localUpdatedAt(saved.data),
        );
        applyLocalMerged(mergedAfter, timestamp);
        return;
      }

      const merged = mergeAppData(local, remote.data);

      if (sameSyncContent(merged, remote.data)) {
        const timestamp =
          parseTimestamp(remote.updatedAt) ||
          remoteUpdatedAt(remote) ||
          Date.now();
        lastRemoteTs = Math.max(
          remoteUpdatedAt(remote),
          timestamp,
          localUpdatedAt(merged),
        );
        applyLocalMerged(merged, timestamp);
        return;
      }

      const result = await saveRemoteState(userId, merged, remote.revision);
      if (currentUserId !== userId) return;

      const saved: RemoteState = {
        data: result.data,
        updatedAt: result.updatedAt,
        revision: result.revision,
      };

      if (!result.accepted) {
        remote = saved;
        continue;
      }

      const timestamp = parseTimestamp(saved.updatedAt) || Date.now();
      const current = useAppStore.getState().data;
      const mergedAfter = mergeAppData(current, saved.data);
      const noMoreLocalChanges = sameSyncContent(mergedAfter, saved.data);

      if (noMoreLocalChanges) {
        lastRemoteTs = Math.max(
          timestamp,
          localUpdatedAt(mergedAfter),
          localUpdatedAt(saved.data),
        );
        applyLocalMerged(mergedAfter, timestamp);
        return;
      }

      // O usuário editou enquanto o envio estava em andamento: mescla de novo.
      remote = saved;
    }

    throw new Error(
      'Não foi possível sincronizar após várias tentativas. Tente novamente.',
    );
  }

  async function flushPush(): Promise<void> {
    if (!currentUserId || !reconciled || syncing) return;

    const data = useAppStore.getState().data;
    if (localUpdatedAt(data) <= lastRemoteTs) return;

    await reconcile();
  }

  async function reconcile(): Promise<void> {
    if (!supabase || !currentUserId || syncing) return;

    const userId = currentUserId;
    syncing = true;
    set({ status: 'syncing', error: null });

    try {
      await syncWithServer(userId);
      if (currentUserId === userId) {
        set({ status: 'synced', error: null, lastSyncedAt: Date.now() });
      }
    } catch (error) {
      if (currentUserId === userId) {
        set({ status: 'error', error: messageFrom(error) });
      }
    } finally {
      syncing = false;
    }
  }

  async function applySession(session: Session | null): Promise<void> {
    const user = session?.user ?? null;

    if (!user) {
      currentUserId = null;
      reconciled = false;
      lastRemoteTs = 0;
      set({ user: null, status: 'signed_out', error: null });
      return;
    }

    const sameUser = currentUserId === user.id;
    currentUserId = user.id;
    set({ user: { id: user.id, email: user.email ?? null } });

    if (sameUser) return;

    reconciled = false;
    await reconcile();
    reconciled = true;

    if (localUpdatedAt(useAppStore.getState().data) > lastRemoteTs) {
      schedulePush();
    }
  }

  return {
    status: isSupabaseConfigured ? 'loading' : 'disabled',
    user: null,
    error: null,
    lastSyncedAt: null,
    googleEnabled: googleLoginEnabled,

    init: () => {
      if (initialized) return;
      initialized = true;

      if (!supabase) {
        set({ status: 'disabled' });
        return;
      }

      useAppStore.subscribe((state, previous) => {
        if (state.data === previous.data) return;
        schedulePush();
      });

      void supabase.auth
        .getSession()
        .then(({ data }) => applySession(data.session))
        .catch((error: unknown) => {
          set({ status: 'error', error: messageFrom(error) });
        });

      supabase.auth.onAuthStateChange((_event, session) => {
        // Evita deadlock: chamadas assíncronas saem do callback do Supabase.
        window.setTimeout(() => {
          void applySession(session);
        }, 0);
      });

      window.addEventListener('online', () => {
        if (currentUserId && get().status !== 'syncing') void reconcile();
      });

      window.setInterval(() => {
        if (
          currentUserId &&
          !syncing &&
          document.visibilityState === 'visible'
        ) {
          void reconcile();
        }
      }, PULL_INTERVAL_MS);
    },

    signIn: async (email, password) => {
      if (!supabase) {
        return { ok: false, message: 'Sincronização não configurada.' };
      }

      set({ status: 'loading', error: null });
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        const message = friendlyAuthError(error.message);
        set({ status: 'signed_out', error: message });
        return { ok: false, message };
      }

      await applySession(data.session);
      return { ok: true, message: 'Sessão iniciada.' };
    },

    signUp: async (email, password) => {
      if (!supabase) {
        return { ok: false, message: 'Sincronização não configurada.' };
      }

      set({ status: 'loading', error: null });
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { emailRedirectTo: authRedirectUrl() },
      });

      if (error) {
        const message = friendlyAuthError(error.message);
        set({ status: 'signed_out', error: message });
        return { ok: false, message };
      }

      if (!data.session) {
        set({ status: 'signed_out', error: null });
        return {
          ok: true,
          needsConfirmation: true,
          message: 'Conta criada. Confirme o e-mail para entrar.',
        };
      }

      await applySession(data.session);
      return { ok: true, message: 'Conta criada e sessão iniciada.' };
    },

    signInWithGoogle: async () => {
      if (!supabase) {
        return { ok: false, message: 'Sincronização não configurada.' };
      }

      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: authRedirectUrl() },
      });

      if (error) {
        const message = friendlyAuthError(error.message);
        set({ status: 'signed_out', error: message });
        return { ok: false, message };
      }

      return { ok: true };
    },

    signOut: async () => {
      if (!supabase) return;

      if (pushTimer !== null) {
        window.clearTimeout(pushTimer);
        pushTimer = null;
      }

      await supabase.auth.signOut();
      await applySession(null);
    },

    syncNow: async () => {
      if (!currentUserId || syncing) return false;
      await reconcile();
      return true;
    },

    clearError: () => {
      set((state) => ({
        error: null,
        status:
          state.status === 'error'
            ? state.user
              ? 'synced'
              : 'signed_out'
            : state.status,
      }));
    },
  };
});
