import "@/customCards/lab/shared/lab.css";

type LabTab<Value extends string> = { value: Value; label: string; count?: number };

type Props<Value extends string> = {
  label: string;
  tabs: readonly LabTab<Value>[];
  value: Value;
  onChange: (value: Value) => void;
};

export function LabTabs<Value extends string>({ label, tabs, value, onChange }: Props<Value>) {
  return (
    <nav className="cc-lab-tabs" aria-label={label}>
      {tabs.map((tab) => (
        <button
          key={tab.value}
          type="button"
          aria-current={tab.value === value ? "page" : undefined}
          onClick={() => onChange(tab.value)}
        >
          <span>{tab.label}</span>
          {tab.count === undefined ? null : <b>{tab.count}</b>}
        </button>
      ))}
    </nav>
  );
}
