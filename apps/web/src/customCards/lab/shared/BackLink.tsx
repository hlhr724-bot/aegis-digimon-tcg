import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { LabLink } from "@/customCards/lab/shared/LabLink";
import { Icons } from "@/design/icons";
import type { AppRoute } from "@/routes";
import "@/customCards/lab/shared/lab.css";

type Props = Pick<CustomCardsScreenProps, "navigate"> & { route: AppRoute; label: string };

export function BackLink({ route, label, navigate }: Props) {
  return (
    <LabLink className="cc-back-link" route={route} navigate={navigate}>
      <Icons.ChevronLeft size={18} />
      <span>{label}</span>
    </LabLink>
  );
}
