import { memo, useRef, useState, useSyncExternalStore } from "react";
import { Tooltip } from "radix-ui";
import { ConnectionQuality } from "@aegis/shared/protocol/ConnectionQuality";
import { getConnectionQualityForLatency } from "@aegis/shared/protocol/getConnectionQualityForLatency";
import type { LatencyStore } from "@/net/createLatencyStore";
import type { TranslationKey } from "@/i18n/translationTypes";
import { useTranslation } from "@/i18n/useTranslation";
import "./connectionSignal.css";

const SIGNAL_LEVELS = [1, 2, 3, 4] as const;

const STATUS_KEYS: Record<ConnectionQuality, TranslationKey> = {
  [ConnectionQuality.EXCELLENT.value]: "connectionSignal.excellent",
  [ConnectionQuality.GOOD.value]: "connectionSignal.good",
  [ConnectionQuality.FAIR.value]: "connectionSignal.fair",
  [ConnectionQuality.POOR.value]: "connectionSignal.poor",
};

type Props = {
  connected: boolean;
  latency: LatencyStore;
};

export const ConnectionSignal = memo(function ConnectionSignal({ connected, latency }: Props) {
  const { t } = useTranslation();
  const latencyMs = useSyncExternalStore(latency.subscribe, latency.get);
  const [open, setOpen] = useState(false);
  const wasOpenOnPress = useRef(false);
  if (latencyMs === undefined) return null;
  const shown = connected ? getConnectionQualityForLatency(latencyMs) : undefined;
  const status = shown ? t(STATUS_KEYS[shown.value]) : t("connectionSignal.disconnected");
  const label = shown ? t("connectionSignal.withLatency", { status, ms: latencyMs }) : status;
  const hint = shown?.value === ConnectionQuality.POOR.value ? t("connectionSignal.poorHint") : undefined;
  const shownQuality = shown?.value ?? "disconnected";
  return (
    <Tooltip.Provider delayDuration={150}>
      <Tooltip.Root open={open} onOpenChange={setOpen}>
        <Tooltip.Trigger asChild>
          <span
            className="connection-signal"
            role="img"
            tabIndex={0}
            aria-label={hint ? `${label}. ${hint}` : label}
            data-quality={shownQuality}
            data-testid="connection-signal"
            onPointerDown={() => {
              wasOpenOnPress.current = open;
            }}
            onClick={(event) => {
              event.preventDefault();
              setOpen(!wasOpenOnPress.current);
            }}
          >
            {SIGNAL_LEVELS.map((level) => (
              <i key={level} data-lit={shown && level <= shown.bars ? "" : undefined} />
            ))}
          </span>
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content
            className="connection-signal-tooltip"
            data-quality={shownQuality}
            side="top"
            sideOffset={6}
            collisionPadding={12}
          >
            <span className="connection-signal-tooltip__status">{status}</span>
            {shown ? <span className="connection-signal-tooltip__latency">{latencyMs} ms</span> : null}
            {hint ? <span className="connection-signal-tooltip__hint">{hint}</span> : null}
            <Tooltip.Arrow className="connection-signal-tooltip__arrow" width={10} height={5} />
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
    </Tooltip.Provider>
  );
});
