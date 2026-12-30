import { useId } from "react";
import { Icons } from "@/design/icons";
import "@/customCards/lab/shared/lab.css";

type Props = {
  label: string;
  value: string;
  placeholder?: string;
  maxLength?: number;
  onChange: (value: string) => void;
};

export function SearchField({ label, value, placeholder = label, maxLength, onChange }: Props) {
  const id = useId();
  return (
    <div className="cc-search-field">
      <Icons.Search size={18} />
      <label className="aegis-sr-only" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className="aegis-field__control"
        type="search"
        autoComplete="off"
        value={value}
        placeholder={placeholder}
        maxLength={maxLength}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}
