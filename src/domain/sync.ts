import type { AppData } from './types';

export interface RemoteState {
  data: AppData;
  /** `updated_at` gravado pelo banco, em ISO. */
  updatedAt: string;
}

export type SyncDecision = 'push' | 'pull' | 'noop';

export function parseTimestamp(value: string | undefined | null): number {
  if (!value) return 0;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function localUpdatedAt(data: AppData): number {
  return parseTimestamp(data.updatedAt);
}

export function remoteUpdatedAt(remote: RemoteState): number {
  return Math.max(
    parseTimestamp(remote.updatedAt),
    parseTimestamp(remote.data?.updatedAt),
  );
}

/**
 * Resolução de conflito simples (last-write-wins).
 *
 * - Sem estado remoto: envia o local.
 * - Remoto mais novo: baixa o remoto.
 * - Local mais novo: envia o local.
 * - Empate: nada a fazer.
 *
 * O `updatedAt` do local é carimbado a cada alteração. O remoto usa o
 * `updated_at` do banco, que é atualizado a cada envio.
 */
export function decideSync(
  local: AppData,
  remote: RemoteState | null,
): SyncDecision {
  if (!remote) return 'push';

  const localTs = localUpdatedAt(local);
  const remoteTs = remoteUpdatedAt(remote);

  if (remoteTs > localTs) return 'pull';
  if (localTs > remoteTs) return 'push';
  return 'noop';
}
