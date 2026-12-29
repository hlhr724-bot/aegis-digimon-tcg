import { Suspense } from "react";
import { CommunityPage } from "@/community/CommunityPage";
import { CommunitySection } from "@/community/CommunitySection";
import { getCommunitySectionRoute } from "@/community/getCommunitySectionRoute";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { LabSkeleton } from "@/customCards/lab/shared/LabSkeleton";
import type { CustomCardsRoute } from "@/customCards/navigation/CustomCardsRoute";
import { createLazyComponent } from "@/net/createLazyComponent";

type Props = CustomCardsScreenProps & {
  rankedEnabled: boolean;
  route: Exclude<CustomCardsRoute, { kind: "play" }>;
};

const BrowseSetsScreen = createLazyComponent({
  load: () => import("@/customCards/lab/BrowseSetsScreen"),
  pick: (module) => module.BrowseSetsScreen,
});
const CardLabScreen = createLazyComponent({
  load: () => import("@/customCards/lab/CardLabScreen"),
  pick: (module) => module.CardLabScreen,
});
const SetPageScreen = createLazyComponent({
  load: () => import("@/customCards/lab/SetPageScreen"),
  pick: (module) => module.SetPageScreen,
});
const SetWorkspaceScreen = createLazyComponent({
  load: () => import("@/customCards/lab/SetWorkspaceScreen"),
  pick: (module) => module.SetWorkspaceScreen,
});
const CardEditorScreen = createLazyComponent({
  load: () => import("@/customCards/editor/CardEditorScreen"),
  pick: (module) => module.CardEditorScreen,
});
const CustomDeckScreen = createLazyComponent({
  load: () => import("@/customCards/deck/CustomDeckScreen"),
  pick: (module) => module.CustomDeckScreen,
});

export function CustomCardsScreens({ route, rankedEnabled, ...screenProps }: Props) {
  switch (route.kind) {
    case "browse":
      return (
        <CommunityPage
          section={CommunitySection.CUSTOM.value}
          metaAvailable={rankedEnabled}
          onSectionChange={(section) => screenProps.navigate(getCommunitySectionRoute(section))}
        >
          <Suspense fallback={<LabSkeleton shape="tiles" />}>
            <BrowseSetsScreen {...screenProps} />
          </Suspense>
        </CommunityPage>
      );
    case "lab":
      return <CardLabScreen {...screenProps} />;
    case "set":
      return <SetPageScreen key={route.setId} setId={route.setId} {...screenProps} />;
    case "workspace":
      return <SetWorkspaceScreen key={route.setId} setId={route.setId} {...screenProps} />;
    case "card":
      return (
        <CardEditorScreen
          key={`${route.setId}:${route.cardNumber ?? "new"}`}
          setId={route.setId}
          cardNumber={route.cardNumber}
          {...screenProps}
        />
      );
    case "deck":
    case "newDeck":
    case "showcaseDeck":
      return <CustomDeckScreen key={JSON.stringify(route)} target={route} {...screenProps} />;
  }
}
