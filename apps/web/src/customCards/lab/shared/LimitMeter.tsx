import "@/customCards/lab/shared/lab.css";

type Props = { label: string; value: number; limit: number };

export function LimitMeter({ label, value, limit }: Props) {
  return (
    <div className="cc-limit-meter" data-full={value >= limit || undefined}>
      <span>{label}</span>
      <b>
        {value} <small>/ {limit}</small>
      </b>
      <i aria-hidden="true">
        <i style={{ width: `${Math.min(100, (value / limit) * 100)}%` }} />
      </i>
    </div>
  );
}
