import type { ChecklistItem } from '../domain/types';

interface TaskChecklistProps {
  items: ChecklistItem[];
  onToggle?: (itemId: string) => void;
}

export function TaskChecklist({ items, onToggle }: TaskChecklistProps) {
  if (!items.length) return null;

  return (
    <ul className="task-checklist">
      {items.map((item) => (
        <li key={item.id} className={item.done ? 'is-done' : ''}>
          <label>
            <input
              type="checkbox"
              checked={item.done}
              disabled={!onToggle}
              onChange={() => onToggle?.(item.id)}
            />
            <span>{item.text}</span>
          </label>
        </li>
      ))}
    </ul>
  );
}
