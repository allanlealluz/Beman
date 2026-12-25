import { describe, expect, it } from 'vitest';
import { mergeAppData, sameSyncContent } from './merge';
import {
  DEFAULT_SETTINGS,
  INITIAL_DATA,
  type AppData,
  type DailyTask,
  type FocusSession,
  type RoutineItem,
} from './types';

/**
 * Simula a canonização do Postgres jsonb: as chaves de objeto voltam ordenadas
 * por comprimento e depois por bytes (`SELECT '{"b":1,"aa":2}'::jsonb` grava
 * `{"b": 1, "aa": 2}`), diferente da ordem de inserção do JavaScript.
 */
function jsonbCanonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(jsonbCanonicalize);
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const sorted = Object.keys(record).sort((a, b) =>
      a.length !== b.length ? a.length - b.length : a < b ? -1 : a > b ? 1 : 0,
    );
    return Object.fromEntries(
      sorted.map((key) => [key, jsonbCanonicalize(record[key])]),
    );
  }
  return value;
}

/** Ida e volta pelo banco: grava no jsonb e devolve para o cliente. */
function roundTrip(data: AppData): AppData {
  return JSON.parse(JSON.stringify(jsonbCanonicalize(data))) as AppData;
}

const timestamp = '2026-12-25T10:00:00.000Z';

const session: FocusSession = {
  id: 's1',
  mode: 'focus',
  plannedSeconds: 1500,
  startedAt: '2026-12-24T18:00:00.000Z',
  pausedSeconds: 0,
  status: 'completed',
  endedAt: '2026-12-24T18:25:00.000Z',
  actualSeconds: 1500,
  updatedAt: '2026-12-24T18:25:00.000Z',
};

const task: DailyTask = {
  id: 't1',
  date: '2026-12-24',
  title: 'Estudar',
  status: 'done',
  completedAt: '2026-12-24T18:25:00.000Z',
  pomodorosDone: 2,
  estimatedPomodoros: 4,
  updatedAt: '2026-12-24T18:25:00.000Z',
};

const routineItem: RoutineItem = {
  id: 'r1',
  title: 'Ler 20 páginas',
  weekdays: [1, 3, 5],
  scheduledTime: '08:00',
  estimatedPomodoros: 1,
  active: true,
  createdAt: '2026-12-20T08:00:00.000Z',
  updatedAt: '2026-12-20T08:00:00.000Z',
};

const localData: AppData = {
  ...INITIAL_DATA,
  updatedAt: timestamp,
  settings: { ...DEFAULT_SETTINGS },
  profile: { name: 'Maria' },
  profileUpdatedAt: { name: timestamp },
  routineItems: [routineItem],
  dailyTasks: [task],
  sessions: [session],
};

/**
 * Réplica do loop de `syncWithServer` em `useCloudStore`: salva, mergeia de
 * volta e só para quando o conteúdo salvo é igual ao merge. Se isso nunca
 * acontece, o loop estoura em 6 tentativas e o app mostra
 * "Não foi possível sincronizar após várias tentativas. Tente novamente."
 */
function simulateSyncLoop(
  local: AppData,
  initialRemote: AppData | null,
): { attempts: number; converged: boolean; data: AppData } {
  let remote = initialRemote;
  let revision = 1;

  for (let attempt = 1; attempt <= 6; attempt += 1) {
    if (!remote) {
      const saved = roundTrip(local);
      revision += 1;
      const mergedAfter = mergeAppData(local, saved);
      if (sameSyncContent(mergedAfter, saved)) {
        return { attempts: attempt, converged: true, data: saved };
      }
      remote = saved;
      continue;
    }

    const merged = mergeAppData(local, remote);
    if (sameSyncContent(merged, remote)) {
      return { attempts: attempt, converged: true, data: remote };
    }

    const saved = roundTrip(merged);
    revision += 1;
    const mergedAfter = mergeAppData(local, saved);
    if (sameSyncContent(mergedAfter, saved)) {
      return { attempts: attempt, converged: true, data: saved };
    }
    remote = saved;
  }

  return { attempts: 6, converged: false, data: remote ?? local };
}

describe('sincronização vs. chave canônica do jsonb', () => {
  it('mesmo conteúdo com outra ordem de chaves continua igual', () => {
    expect(sameSyncContent(localData, roundTrip(localData))).toBe(true);
  });

  it('converge na primeira sincronização (sem estado remoto)', () => {
    const result = simulateSyncLoop(localData, null);
    expect(result.converged).toBe(true);
    expect(result.attempts).toBeLessThanOrEqual(6);
    // nada do local pode se perder no caminho
    expect(result.data.sessions).toHaveLength(1);
    expect(result.data.dailyTasks).toHaveLength(1);
    expect(result.data.routineItems).toHaveLength(1);
  });

  it('converge com um estado remoto mais antigo', () => {
    const staleRemote: AppData = {
      ...roundTrip(localData),
      updatedAt: '2026-12-20T00:00:00.000Z',
      dailyTasks: [],
      sessions: [],
    };

    const result = simulateSyncLoop(localData, staleRemote);
    expect(result.converged).toBe(true);
    expect(result.data.sessions).toHaveLength(1);
    expect(result.data.dailyTasks).toHaveLength(1);
  });

  it('converge com dois lados diferentes sem apagar progresso', () => {
    const otherDevice: AppData = {
      ...roundTrip(localData),
      updatedAt: '2026-12-25T11:00:00.000Z',
      sessions: [
        session,
        {
          id: 's2',
          mode: 'focus',
          plannedSeconds: 1500,
          startedAt: '2026-12-25T07:00:00.000Z',
          pausedSeconds: 0,
          status: 'completed',
          endedAt: '2026-12-25T07:25:00.000Z',
          actualSeconds: 1500,
          updatedAt: '2026-12-25T07:25:00.000Z',
        },
      ],
    };

    const result = simulateSyncLoop(localData, otherDevice);
    expect(result.converged).toBe(true);
    expect(result.data.sessions).toHaveLength(2);
    expect(result.data.dailyTasks).toHaveLength(1);
  });
});
