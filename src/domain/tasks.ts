import { weekdayOf } from './date';
import type { DailyTask, RoutineItem, TaskStatus } from './types';

export function shouldRunOn(item: RoutineItem, dateKey: string): boolean {
  return item.active && item.weekdays.includes(weekdayOf(dateKey));
}

export function buildTasksForDate(
  items: RoutineItem[],
  existing: DailyTask[],
  dateKey: string,
): DailyTask[] {
  const alreadyCreated = new Set(
    existing
      .filter((task) => task.date === dateKey && task.routineItemId)
      .map((task) => task.routineItemId),
  );

  const created: DailyTask[] = [];

  for (const item of items) {
    if (!shouldRunOn(item, dateKey)) continue;
    if (alreadyCreated.has(item.id)) continue;

    created.push({
      // Determinístico para dois aparelhos não criarem duplicatas da mesma
      // tarefa de rotina no mesmo dia antes de sincronizar.
      id: `routine-${item.id}-${dateKey}`,
      routineItemId: item.id,
      date: dateKey,
      title: item.title,
      notes: item.notes,
      status: 'pending',
      pomodorosDone: 0,
      estimatedPomodoros: item.estimatedPomodoros,
      scheduledTime: item.scheduledTime,
      links: item.links?.length
        ? item.links.map((link) => ({ ...link }))
        : undefined,
    });
  }

  return created;
}

const STATUS_ORDER: Record<TaskStatus, number> = {
  pending: 0,
  done: 1,
  skipped: 2,
};

export function sortDailyTasks(tasks: DailyTask[]): DailyTask[] {
  return [...tasks].sort((a, b) => {
    const byStatus = STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
    if (byStatus !== 0) return byStatus;

    const aTime = a.scheduledTime ?? '99:99';
    const bTime = b.scheduledTime ?? '99:99';
    const byTime = aTime.localeCompare(bTime);
    if (byTime !== 0) return byTime;

    return a.title.localeCompare(b.title, 'pt-BR');
  });
}
