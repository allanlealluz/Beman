import { parseTimestamp } from './sync';
import {
  DEFAULT_SETTINGS,
  INITIAL_DATA,
  type AppData,
  type DailyTask,
  type FocusSession,
  type Profile,
  type RoutineItem,
  type Settings,
  type SyncTombstone,
  type SyncTombstones,
} from './types';

type CollectionKey = keyof SyncTombstones;

type Entity = { id: string; updatedAt?: string; status?: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parseMap(value: unknown): Record<string, string> {
  if (!isRecord(value)) return {};
  const entries = Object.entries(value)
    .filter(
      (entry): entry is [string, string] =>
        typeof entry[1] === 'string' && entry[1].length > 0,
    )
    .sort(([a], [b]) => a.localeCompare(b));
  return Object.fromEntries(entries);
}

function parseTombstoneList(value: unknown): SyncTombstone[] {
  if (!Array.isArray(value)) return [];
  const byId = new Map<string, string>();

  for (const entry of value) {
    if (!isRecord(entry)) continue;
    if (typeof entry.id !== 'string' || !entry.id) continue;
    if (typeof entry.deletedAt !== 'string' || !entry.deletedAt) continue;

    const previous = byId.get(entry.id);
    if (
      !previous ||
      parseTimestamp(entry.deletedAt) > parseTimestamp(previous) ||
      (parseTimestamp(entry.deletedAt) === parseTimestamp(previous) &&
        entry.deletedAt > previous)
    ) {
      byId.set(entry.id, entry.deletedAt);
    }
  }

  return [...byId.entries()]
    .map(([id, deletedAt]) => ({ id, deletedAt }))
    .sort((a, b) => a.id.localeCompare(b.id));
}

export function normalizeTombstones(raw: unknown): SyncTombstones {
  const source = isRecord(raw) ? raw : {};
  return {
    routineItems: parseTombstoneList(source.routineItems),
    dailyTasks: parseTombstoneList(source.dailyTasks),
    sessions: parseTombstoneList(source.sessions),
  };
}

export function addTombstones(
  raw: unknown,
  collection: CollectionKey,
  ids: string[],
  deletedAt: string,
): SyncTombstones {
  const current = normalizeTombstones(raw);
  const byId = new Map(
    current[collection].map((entry) => [entry.id, entry.deletedAt]),
  );

  for (const id of ids) {
    if (!id) continue;
    const previous = byId.get(id);
    if (
      !previous ||
      parseTimestamp(deletedAt) >= parseTimestamp(previous)
    ) {
      byId.set(id, deletedAt);
    }
  }

  const list = [...byId.entries()]
    .map(([id, stamp]) => ({ id, deletedAt: stamp }))
    .sort((a, b) => a.id.localeCompare(b.id));

  return { ...current, [collection]: list };
}

function normalizeList<T extends Entity>(raw: unknown): T[] {
  return Array.isArray(raw) ? (raw.filter(isRecord) as unknown as T[]) : [];
}

function timestampIso(timestamp: number): string | undefined {
  return timestamp > 0 ? new Date(timestamp).toISOString() : undefined;
}

function entityTimestamp(entity: Entity, fallback: number): number {
  const explicit = parseTimestamp(entity.updatedAt);
  if (explicit) return explicit;

  const legacy = entity as Entity & {
    createdAt?: string;
    startedAt?: string;
    completedAt?: string;
  };
  return (
    parseTimestamp(legacy.createdAt) ||
    parseTimestamp(legacy.startedAt) ||
    parseTimestamp(legacy.completedAt) ||
    fallback
  );
}

/**
 * `JSON.stringify` com as chaves ordenadas.
 *
 * O Postgres `jsonb` devolve os objetos com ordem canônica de chaves
 * (por comprimento e depois por bytes), enquanto o JavaScript preserva a
 * ordem de inserção. Comparar os dois com `JSON.stringify` faria conteúdo
 * idêntico parecer diferente e impediria a sincronização de convergir.
 */
function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(',')}]`;
  }

  const record = value as Record<string, unknown>;
  const entries = Object.keys(record)
    .filter((key) => record[key] !== undefined)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`);
  return `{${entries.join(',')}}`;
}

function preferOnTie<T extends Entity>(a: T, b: T): T {
  const aDone = a.status === 'done' || a.status === 'completed';
  const bDone = b.status === 'done' || b.status === 'completed';
  if (aDone !== bDone) return aDone ? a : b;
  return stableStringify(a) >= stableStringify(b) ? a : b;
}

function compareEntities<T extends Entity>(
  a: T,
  aTs: number,
  b: T,
  bTs: number,
): number {
  if (aTs !== bTs) return aTs > bTs ? 1 : -1;
  const aJson = stableStringify(a);
  const bJson = stableStringify(b);
  if (aJson === bJson) return 0;
  return aJson === stableStringify(preferOnTie(a, b)) ? 1 : -1;
}

function mergeCollection<T extends Entity>(
  localItems: T[],
  remoteItems: T[],
  localTombstones: SyncTombstone[],
  remoteTombstones: SyncTombstone[],
  localFallback: number,
  remoteFallback: number,
): { items: T[]; tombstones: SyncTombstone[] } {
  const tombstoneMap = new Map<string, string>();
  for (const entry of [...localTombstones, ...remoteTombstones]) {
    const previous = tombstoneMap.get(entry.id);
    if (
      !previous ||
      parseTimestamp(entry.deletedAt) > parseTimestamp(previous) ||
      (parseTimestamp(entry.deletedAt) === parseTimestamp(previous) &&
        entry.deletedAt > previous)
    ) {
      tombstoneMap.set(entry.id, entry.deletedAt);
    }
  }

  const merged = new Map<string, { item: T; timestamp: number }>();

  const consider = (item: T, fallback: number) => {
    if (!item?.id) return;
    const timestamp = entityTimestamp(item, fallback);
    const previous = merged.get(item.id);
    if (
      !previous ||
      compareEntities(item, timestamp, previous.item, previous.timestamp) > 0
    ) {
      merged.set(item.id, { item, timestamp });
    }
  };

  for (const item of localItems) consider(item, localFallback);
  for (const item of remoteItems) consider(item, remoteFallback);

  const items = [...merged.values()]
    .filter(({ item, timestamp }) => {
      const deletedAt = tombstoneMap.get(item.id);
      if (!deletedAt) return true;
      const deletedTs = parseTimestamp(deletedAt);
      return deletedTs > 0 && timestamp > deletedTs;
    })
    .map(({ item }) => item)
    .sort((a, b) => a.id.localeCompare(b.id));

  const tombstones = [...tombstoneMap.entries()]
    .map(([id, deletedAt]) => ({ id, deletedAt }))
    .sort((a, b) => a.id.localeCompare(b.id));

  return { items, tombstones };
}

function dedupeRoutineTasks(items: DailyTask[]): DailyTask[] {
  const byLogicalKey = new Map<string, DailyTask>();

  for (const item of items) {
    const key = item.routineItemId
      ? `routine:${item.routineItemId}:${item.date}`
      : `id:${item.id}`;
    const previous = byLogicalKey.get(key);
    if (!previous) {
      byLogicalKey.set(key, item);
      continue;
    }

    const itemDone = item.status === 'done';
    const previousDone = previous.status === 'done';
    let winner: DailyTask;
    if (itemDone !== previousDone) {
      winner = itemDone ? item : previous;
    } else {
      const itemTs = entityTimestamp(item, 0);
      const previousTs = entityTimestamp(previous, 0);
      winner =
        compareEntities(item, itemTs, previous, previousTs) > 0
          ? item
          : previous;
    }
    byLogicalKey.set(key, winner);
  }

  return [...byLogicalKey.values()].sort((a, b) =>
    a.id.localeCompare(b.id),
  );
}

function chooseField<T>(
  localValue: T,
  localTs: number,
  remoteValue: T,
  remoteTs: number,
): { value: T; timestamp: number } {
  if (localTs > remoteTs) return { value: localValue, timestamp: localTs };
  if (remoteTs > localTs) return { value: remoteValue, timestamp: remoteTs };

  const localJson = stableStringify(localValue);
  const remoteJson = stableStringify(remoteValue);
  if (localJson === remoteJson) {
    return { value: localValue, timestamp: localTs };
  }
  return localJson >= remoteJson
    ? { value: localValue, timestamp: localTs }
    : { value: remoteValue, timestamp: remoteTs };
}

function mergeFields<T extends Record<string, unknown>>(
  localValue: T,
  remoteValue: T,
  localTimestamps: Record<string, string>,
  remoteTimestamps: Record<string, string>,
  localFallback: number,
  remoteFallback: number,
  keys: string[],
): { value: T; updatedAt: Record<string, string>; latest: number } {
  const merged: Record<string, unknown> = {};
  const updatedAt: Record<string, string> = {};
  let latest = 0;

  const allKeys = new Set([
    ...keys,
    ...Object.keys(localValue),
    ...Object.keys(remoteValue),
  ]);
  const localHasMap = Object.keys(localTimestamps).length > 0;
  const remoteHasMap = Object.keys(remoteTimestamps).length > 0;

  for (const key of [...allKeys].sort()) {
    const localTs =
      parseTimestamp(localTimestamps[key]) ||
      (localHasMap ? 0 : localFallback);
    const remoteTs =
      parseTimestamp(remoteTimestamps[key]) ||
      (remoteHasMap ? 0 : remoteFallback);
    const chosen = chooseField(
      localValue[key],
      localTs,
      remoteValue[key],
      remoteTs,
    );

    if (chosen.value !== undefined) {
      merged[key] = chosen.value;
    }
    const iso = timestampIso(chosen.timestamp);
    if (iso) updatedAt[key] = iso;
    latest = Math.max(latest, chosen.timestamp);
  }

  return { value: merged as T, updatedAt, latest };
}

function maxTimestamp(values: number[]): number {
  return values.reduce((max, value) => (value > max ? value : max), 0);
}

/**
 * Merge determinístico e comutativo de dois estados do app.
 *
 * - Entidades são unidas por id; em conflito na mesma entidade vence o
 *   `updatedAt` mais novo.
 * - Deleções viram tombstones com carimbo; um item só some se o tombstone for
 *   mais novo que a última alteração dele.
 * - Configurações e perfil são mesclados por campo usando o carimbo de cada
 *   campo.
 */
export function mergeAppData(local: AppData, remote: AppData): AppData {
  const localTombstones = normalizeTombstones(local.tombstones);
  const remoteTombstones = normalizeTombstones(remote.tombstones);

  const localRootTs = parseTimestamp(local.updatedAt);
  const remoteRootTs = parseTimestamp(remote.updatedAt);

  const localSettingsTimestamps = parseMap(local.settingsUpdatedAt);
  const remoteSettingsTimestamps = parseMap(remote.settingsUpdatedAt);
  const localProfileTimestamps = parseMap(local.profileUpdatedAt);
  const remoteProfileTimestamps = parseMap(remote.profileUpdatedAt);

  const localSettings: Settings = {
    ...DEFAULT_SETTINGS,
    ...(isRecord(local.settings) ? local.settings : {}),
  };
  const remoteSettings: Settings = {
    ...DEFAULT_SETTINGS,
    ...(isRecord(remote.settings) ? remote.settings : {}),
  };
  const localProfile: Profile = {
    ...INITIAL_DATA.profile,
    ...(isRecord(local.profile) ? local.profile : {}),
  };
  const remoteProfile: Profile = {
    ...INITIAL_DATA.profile,
    ...(isRecord(remote.profile) ? remote.profile : {}),
  };

  const settingsMerged = mergeFields(
    localSettings as unknown as Record<string, unknown>,
    remoteSettings as unknown as Record<string, unknown>,
    localSettingsTimestamps,
    remoteSettingsTimestamps,
    localRootTs,
    remoteRootTs,
    Object.keys(DEFAULT_SETTINGS),
  );
  const profileMerged = mergeFields(
    localProfile as unknown as Record<string, unknown>,
    remoteProfile as unknown as Record<string, unknown>,
    localProfileTimestamps,
    remoteProfileTimestamps,
    localRootTs,
    remoteRootTs,
    Object.keys(INITIAL_DATA.profile),
  );

  const routineMerged = mergeCollection<RoutineItem>(
    normalizeList<RoutineItem>(local.routineItems),
    normalizeList<RoutineItem>(remote.routineItems),
    localTombstones.routineItems,
    remoteTombstones.routineItems,
    localRootTs,
    remoteRootTs,
  );
  const tasksMerged = mergeCollection<DailyTask>(
    normalizeList<DailyTask>(local.dailyTasks),
    normalizeList<DailyTask>(remote.dailyTasks),
    localTombstones.dailyTasks,
    remoteTombstones.dailyTasks,
    localRootTs,
    remoteRootTs,
  );
  const sessionsMerged = mergeCollection<FocusSession>(
    normalizeList<FocusSession>(local.sessions),
    normalizeList<FocusSession>(remote.sessions),
    localTombstones.sessions,
    remoteTombstones.sessions,
    localRootTs,
    remoteRootTs,
  );

  const allTimestamps = [
    localRootTs,
    remoteRootTs,
    settingsMerged.latest,
    profileMerged.latest,
    ...routineMerged.tombstones.map((entry) => parseTimestamp(entry.deletedAt)),
    ...tasksMerged.tombstones.map((entry) => parseTimestamp(entry.deletedAt)),
    ...sessionsMerged.tombstones.map((entry) => parseTimestamp(entry.deletedAt)),
    ...routineMerged.items.map((item) => entityTimestamp(item, localRootTs)),
    ...tasksMerged.items.map((item) => entityTimestamp(item, localRootTs)),
    ...sessionsMerged.items.map((item) => entityTimestamp(item, localRootTs)),
  ];

  return {
    schemaVersion: 1,
    updatedAt: timestampIso(maxTimestamp(allTimestamps)) ?? '',
    profile: profileMerged.value as unknown as Profile,
    profileUpdatedAt: profileMerged.updatedAt,
    settings: settingsMerged.value as unknown as Settings,
    settingsUpdatedAt: settingsMerged.updatedAt,
    routineItems: routineMerged.items,
    dailyTasks: dedupeRoutineTasks(tasksMerged.items),
    sessions: sessionsMerged.items,
    tombstones: {
      routineItems: routineMerged.tombstones,
      dailyTasks: tasksMerged.tombstones,
      sessions: sessionsMerged.tombstones,
    },
  };
}

function sortedById<T extends { id: string }>(items: T[] | undefined): T[] {
  return [...(Array.isArray(items) ? items : [])].sort((a, b) =>
    String(a.id).localeCompare(String(b.id)),
  );
}

/** Assinatura estável do conteúdo sincronizável (ignora o carimbo raiz). */
export function syncSignature(data: AppData): string {
  const tombstones = normalizeTombstones(data.tombstones);
  return stableStringify({
    schemaVersion: 1,
    profile: data.profile,
    profileUpdatedAt: parseMap(data.profileUpdatedAt),
    settings: data.settings,
    settingsUpdatedAt: parseMap(data.settingsUpdatedAt),
    routineItems: sortedById(data.routineItems),
    dailyTasks: sortedById(data.dailyTasks),
    sessions: sortedById(data.sessions),
    tombstones: {
      routineItems: tombstones.routineItems,
      dailyTasks: tombstones.dailyTasks,
      sessions: tombstones.sessions,
    },
  });
}

export function sameSyncContent(a: AppData, b: AppData): boolean {
  return syncSignature(a) === syncSignature(b);
}

export function stampAllEntities(
  data: AppData,
  timestamp: string,
): Pick<
  AppData,
  | 'routineItems'
  | 'dailyTasks'
  | 'sessions'
  | 'settingsUpdatedAt'
  | 'profileUpdatedAt'
> {
  const settingsKeys = Object.keys(DEFAULT_SETTINGS);
  const profileKeys = Object.keys(INITIAL_DATA.profile);

  return {
    routineItems: data.routineItems.map((item) => ({
      ...item,
      updatedAt: timestamp,
    })),
    dailyTasks: data.dailyTasks.map((item) => ({
      ...item,
      updatedAt: timestamp,
    })),
    sessions: data.sessions.map((item) => ({
      ...item,
      updatedAt: timestamp,
    })),
    settingsUpdatedAt: Object.fromEntries(
      settingsKeys.map((key) => [key, timestamp]),
    ),
    profileUpdatedAt: Object.fromEntries(
      profileKeys.map((key) => [key, timestamp]),
    ),
  };
}
