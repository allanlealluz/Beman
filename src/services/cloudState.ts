import type { RemoteState } from '../domain/sync';
import type { AppData } from '../domain/types';
import { supabase } from './supabase';

const TABLE = 'app_state';
const SAVE_RPC = 'beman_save_app_state';

export interface SaveRemoteResult {
  accepted: boolean;
  revision: number;
  updatedAt: string;
  data: AppData;
}

export async function fetchRemoteState(
  userId: string,
): Promise<RemoteState | null> {
  if (!supabase) return null;

  const { data, error } = await supabase
    .from(TABLE)
    .select('data, updated_at, revision')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;

  return {
    data: data.data as AppData,
    updatedAt: String(data.updated_at ?? ''),
    revision: Number(data.revision ?? 0),
  };
}

/**
 * Envia o estado mesclado usando compare-and-swap por revisão.
 *
 * - `accepted: true`: a linha foi gravada e voltou com a nova revisão.
 * - `accepted: false`: outro aparelho gravou antes; `data`/`revision` trazem o
 *   estado atual para o cliente mesclar de novo e tentar outra vez.
 */
export async function saveRemoteState(
  userId: string,
  data: AppData,
  expectedRevision: number,
): Promise<SaveRemoteResult> {
  if (!supabase) throw new Error('Sincronização não configurada.');

  const { data: rows, error } = await supabase.rpc(SAVE_RPC, {
    p_user_id: userId,
    p_expected_revision: expectedRevision,
    p_data: data,
  });

  if (error) throw new Error(error.message);

  const row = Array.isArray(rows) ? rows[0] : rows;
  if (!row) throw new Error('Resposta vazia ao salvar na nuvem.');

  return {
    accepted: Boolean(row.accepted),
    revision: Number(row.revision ?? 0),
    updatedAt: String(row.updated_at ?? ''),
    data: row.data as AppData,
  };
}
