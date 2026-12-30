import type { IconComponent } from "@/design/icons";
import "@/customCards/components/segmentedControl.css";

type SegmentedOption<Value extends string> = {
  value: Value;
  label: string;
  icon?: IconComponent;
  disabled?: boolean;
};

type Props<Value extends string> = {
  label: string;
  options: readonly SegmentedOption<Value>[];
  value: Value;
  onChange: (value: Value) => void;
};

export function SegmentedControl<Value extends string>({ label, options, value, onChange }: Props<Value>) {
  return (
    <div className="cc-segmented" role="group" aria-label={label}>
      {options.map(({ value: optionValue, label: optionLabel, icon: Icon, disabled }) => (
        <button
          key={optionValue}
          type="button"
          aria-pressed={optionValue === value}
          disabled={disabled}
          onClick={() => onChange(optionValue)}
        >
          {Icon ? <Icon size={16} /> : null}
          <span>{optionLabel}</span>
        </button>
      ))}
    </div>
  );
}
