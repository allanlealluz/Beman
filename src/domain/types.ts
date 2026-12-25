export type SessionMode = 'focus' | 'short_break' | 'long_break';
export type SessionStatus = 'running' | 'paused' | 'completed' | 'abandoned';
export type TaskStatus = 'pending' | 'done' | 'skipped';

export interface ResourceLink {
  id: string;
  label: string;
  url: string;
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface RoutineItem {
  id: string;
  title: string;
  notes?: string;
  weekdays: number[];
  scheduledTime?: string;
  estimatedPomodoros: number;
  active: boolean;
  createdAt: string;
  updatedAt?: string;
  links?: ResourceLink[];
}

export interface DailyTask {
  id: string;
  routineItemId?: string;
  date: string;
  title: string;
  notes?: string;
  checklist?: ChecklistItem[];
  status: TaskStatus;
  completedAt?: string;
  pomodorosDone: number;
  estimatedPomodoros: number;
  scheduledTime?: string;
  updatedAt?: string;
  links?: ResourceLink[];
}

export interface FocusSession {
  id: string;
  taskId?: string;
  mode: SessionMode;
  plannedSeconds: number;
  startedAt: string;
  endedAt?: string;
  pausedAt?: string;
  pausedSeconds: number;
  actualSeconds?: number;
  status: SessionStatus;
  note?: string;
  updatedAt?: string;
}

export interface Settings {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  longBreakEvery: number;
  autoStartBreaks: boolean;
  autoStartFocus: boolean;
  sound: boolean;
  dailyGoalPomodoros: number;
}

export interface Profile {
  name: string;
}

export interface SyncTombstone {
  id: string;
  deletedAt: string;
}

export interface SyncTombstones {
  routineItems: SyncTombstone[];
  dailyTasks: SyncTombstone[];
  sessions: SyncTombstone[];
}

export interface AppData {
  schemaVersion: number;
  /** Última alteração local, usada para resolver conflitos de sincronização. */
  updatedAt: string;
  /** Carimbo por campo para mesclar configurações sem perder edições. */
  settingsUpdatedAt?: Partial<Record<keyof Settings, string>>;
  /** Carimbo por campo para mesclar o perfil sem perder edições. */
  profileUpdatedAt?: Partial<Record<keyof Profile, string>>;
  profile: Profile;
  settings: Settings;
  routineItems: RoutineItem[];
  dailyTasks: DailyTask[];
  sessions: FocusSession[];
  /** Lápides das entidades removidas, para a deleção se propagar no merge. */
  tombstones: SyncTombstones;
}

export const DEFAULT_SETTINGS: Settings = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  longBreakEvery: 4,
  autoStartBreaks: false,
  autoStartFocus: false,
  sound: true,
  dailyGoalPomodoros: 4,
};

export const INITIAL_DATA: AppData = {
  schemaVersion: 1,
  updatedAt: '',
  profile: { name: '' },
  settings: DEFAULT_SETTINGS,
  routineItems: [],
  dailyTasks: [],
  sessions: [],
  tombstones: {
    routineItems: [],
    dailyTasks: [],
    sessions: [],
  },
};
