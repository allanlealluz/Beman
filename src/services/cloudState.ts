import type { RemoteState } from '../domain/sync';
import type { AppData } from '../domain/types';
import { supabase } from './supabase';

const TABLE = 'app_state';

export async function fetchRemoteState(
  userId: string,
): Promise<RemoteState | null> {
  if (!supabase) return null;

  const { data, error } = await supabase
    .from(TABLE)
    .select('data, updated_at')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;

  return {
    data: data.data as AppData,
    updatedAt: String(data.updated_at ?? ''),
  };
}

/**
 * Grava o estado completo do usuário. Retorna o `updated_at` gerado pelo banco
 * para que o cliente possa alinhar o carimbo local.
 */
export async function saveRemoteState(
  userId: string,
  data: AppData,
): Promise<string> {
  if (!supabase) throw new Error('Sincronização não configurada.');

  const { data: row, error } = await supabase
    .from(TABLE)
    .upsert(
      {
        user_id: userId,
        data,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    )
    .select('updated_at')
    .single();

  if (error) throw new Error(error.message);

  return String(row?.updated_at ?? '');
}
