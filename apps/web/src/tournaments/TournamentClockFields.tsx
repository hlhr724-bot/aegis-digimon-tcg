import type { TournamentClockSettings } from "@aegis/shared/tournaments/TournamentClockSettings";
import { useId } from "react";
import { Switch } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";

type Props = {
  value: TournamentClockSettings | undefined;
  onChange: (value: TournamentClockSettings | undefined) => void;
};

const DEFAULT_JOIN_MINUTES = 5;

const DEFAULT_CLOCKS: TournamentClockSettings = {
  roundMinutes: 45,
  eliminationMinutes: 55,
  finalMinutes: null,
  overtimeMinutes: 5,
  joinMinutes: DEFAULT_JOIN_MINUTES,
};

type ClockRowProps = {
  label: string;
  minutes: number | null;
  min?: number;
  max?: number;
  hint?: string;
  onMinutesChange: (minutes: number) => void;
  onTimedChange?: (timed: boolean) => void;
};

function ClockRow({ label, minutes, min = 1, max = 240, hint, onMinutesChange, onTimedChange }: ClockRowProps) {
  const { t } = useTranslation();
  const inputId = useId();
  return (
    <div className="tournaments-clocks__row">
      <label className="aegis-field__label" htmlFor={inputId}>
        {label}
      </label>
      {onTimedChange ? (
        <Switch
          checked={minutes !== null}
          onChange={onTimedChange}
          label={<span className="aegis-sr-only">{label}</span>}
        />
      ) : null}
      <input
        id={inputId}
        className="aegis-field__control"
        type="number"
        min={min}
        max={max}
        disabled={minutes === null}
        placeholder={t("tournaments.clocks.untimed")}
        value={minutes ?? ""}
        onChange={(event) => onMinutesChange(Number(event.target.value))}
      />
      {hint ? <span className="aegis-field__message">{hint}</span> : null}
    </div>
  );
}

export function TournamentClockFields({ value, onChange }: Props) {
  const { t } = useTranslation();
  return (
    <section className="tournaments-clocks">
      <Switch
        checked={value !== undefined}
        onChange={(enabled) => onChange(enabled ? { ...DEFAULT_CLOCKS } : undefined)}
        label={t("tournaments.clocks.custom")}
        description={t("tournaments.clocks.description")}
      />
      {value ? (
        <div>
          <ClockRow
            label={t("tournaments.clocks.round")}
            minutes={value.roundMinutes}
            onMinutesChange={(roundMinutes) => onChange({ ...value, roundMinutes })}
          />
          <ClockRow
            label={t("tournaments.clocks.elimination")}
            minutes={value.eliminationMinutes}
            onMinutesChange={(eliminationMinutes) => onChange({ ...value, eliminationMinutes })}
          />
          <ClockRow
            label={t("tournaments.topCut.final")}
            minutes={value.finalMinutes}
            onMinutesChange={(finalMinutes) => onChange({ ...value, finalMinutes })}
            onTimedChange={(timed) => onChange({ ...value, finalMinutes: timed ? value.eliminationMinutes : null })}
          />
          <ClockRow
            label={t("tournaments.matchState.overtime")}
            minutes={value.overtimeMinutes}
            min={0}
            max={60}
            onMinutesChange={(overtimeMinutes) => onChange({ ...value, overtimeMinutes })}
          />
          <ClockRow
            label={t("tournaments.clocks.join")}
            minutes={value.joinMinutes === undefined ? DEFAULT_JOIN_MINUTES : value.joinMinutes}
            hint={value.joinMinutes === null ? t("tournaments.clocks.untimedJoinHint") : undefined}
            onMinutesChange={(joinMinutes) => onChange({ ...value, joinMinutes })}
            onTimedChange={(timed) => onChange({ ...value, joinMinutes: timed ? DEFAULT_JOIN_MINUTES : null })}
          />
        </div>
      ) : null}
    </section>
  );
}
