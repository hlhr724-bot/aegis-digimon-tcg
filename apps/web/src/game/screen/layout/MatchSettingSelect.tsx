import { useId } from "react";

type MatchSettingOption<Value extends string> = {
  value: Value;
  label: string;
};

type Props<Value extends string> = {
  label: string;
  description?: string;
  value: Value;
  options: readonly MatchSettingOption<Value>[];
  onChange: (value: Value) => void;
};

export function MatchSettingSelect<Value extends string>({
  label,
  description,
  value,
  options,
  onChange,
}: Props<Value>) {
  const id = useId();
  return (
    <div className="game-arena-settings__row game-arena-settings__choice">
      <div className="game-arena-settings__choice-copy">
        <label htmlFor={id}>{label}</label>
        {description ? <small id={`${id}-description`}>{description}</small> : null}
      </div>
      <select
        id={id}
        value={value}
        aria-describedby={description ? `${id}-description` : undefined}
        onChange={(event) => {
          const choice = options.find((option) => option.value === event.target.value);
          if (choice) {
            onChange(choice.value);
          }
        }}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
