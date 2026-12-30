import type { CustomSetSummary } from "@aegis/shared/customCards/CustomSetContracts";
import { SetIdentityRow } from "@/customCards/components/SetIdentityRow";
import { getCustomCardsPath } from "@/customCards/navigation/getCustomCardsPath";

type Props = { set: CustomSetSummary };

export function StaffSetLink({ set }: Props) {
  return (
    <a className="cc-staff-set-link" href={getCustomCardsPath({ kind: "set", setId: set.setId })}>
      <SetIdentityRow
        name={set.name}
        colors={set.colors}
        iconImageHash={set.iconImageHash}
        authorName={set.authorName}
        build={set.latestBuild}
      />
    </a>
  );
}
