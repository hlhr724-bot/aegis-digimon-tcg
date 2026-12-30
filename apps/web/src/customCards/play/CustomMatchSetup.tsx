import type { ReactNode } from "react";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import type { CustomPlayTarget } from "@/customCards/navigation/CustomCardsRoute";
import type { CustomMatchRequest } from "@/customCards/play/CustomMatchRequest";
import { CustomPlayHub } from "@/customCards/play/CustomPlayHub";
import { JoinCustomRoom } from "@/customCards/play/JoinCustomRoom";

export type CustomMatchOptions = CustomCardsScreenProps & {
  target?: CustomPlayTarget;
  inviteOnly?: boolean;
  onStartMatch: (request: CustomMatchRequest) => void;
};

type Props = CustomMatchOptions & {
  target: CustomPlayTarget;
  launchSlot: HTMLElement | null;
  children: ReactNode;
};

export function CustomMatchSetup({ target, launchSlot, children, ...props }: Props) {
  if (target.roomCode && !target.hostsRoom) {
    return (
      <section className="lobby-setup" aria-labelledby="lobby-setup-title">
        {children}
        <JoinCustomRoom code={target.roomCode} target={target} {...props} />
      </section>
    );
  }
  return (
    <CustomPlayHub target={target} launchSlot={launchSlot} {...props}>
      {children}
    </CustomPlayHub>
  );
}
