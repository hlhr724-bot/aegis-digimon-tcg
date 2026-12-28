import { Suspense } from "react";
import { SegmentedControl } from "@/customCards/components/SegmentedControl";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { LabSkeleton } from "@/customCards/lab/shared/LabSkeleton";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import { Icons } from "@/design/icons";
import { useTranslation } from "@/i18n/useTranslation";
import { createLazyComponent } from "@/net/createLazyComponent";
import "@/customCards/lab/cardLabTab.css";

type Props = CustomCardsScreenProps & { view: "browse" | "mine" };

const BrowseSetsScreen = createLazyComponent({
  load: () => import("@/customCards/lab/BrowseSetsScreen"),
  pick: (module) => module.BrowseSetsScreen,
});
const MySetsScreen = createLazyComponent({
  load: () => import("@/customCards/lab/MySetsScreen"),
  pick: (module) => module.MySetsScreen,
});

export function CardLabTab({ view, ...screenProps }: Props) {
  const { t } = useTranslation();
  const LabScreen = view === "mine" ? MySetsScreen : BrowseSetsScreen;
  return (
    <div className="cc-lab-tab" data-view={view}>
      <SegmentedControl
        label={t("customCards.name.cardLab")}
        value={view}
        options={[
          { value: "browse", label: t("customCards.name.browseSets"), icon: Icons.Compass },
          { value: "mine", label: t("customCards.name.mySets"), icon: Icons.Folder },
        ]}
        onChange={(next) =>
          screenProps.navigate(next === "mine" ? customCardsRoutes.mySets() : customCardsRoutes.browseSets())
        }
      />
      <Suspense fallback={<LabSkeleton shape="tiles" />}>
        <LabScreen {...screenProps} />
      </Suspense>
    </div>
  );
}
