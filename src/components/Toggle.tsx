interface ToggleProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function Toggle({ label, description, checked, onChange }: ToggleProps) {
  return (
    <button
      type="button"
      className={`toggle ${checked ? 'is-on' : ''}`}
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
    >
      <span className="toggle-copy">
        <span className="toggle-label">{label}</span>
        {description ? (
          <span className="toggle-description">{description}</span>
        ) : null}
      </span>
      <span className="toggle-track" aria-hidden>
        <span className="toggle-thumb" />
      </span>
    </button>
  );
}
