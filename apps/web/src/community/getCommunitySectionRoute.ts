import { CommunitySection } from "@/community/CommunitySection";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import type { AppRoute } from "@/routes";

export function getCommunitySectionRoute(section: CommunitySection): AppRoute {
  if (section === CommunitySection.CUSTOM.value) {
    return customCardsRoutes.browseSets();
  }
  if (section === CommunitySection.ROADMAP.value) {
    return { screen: "roadmap" };
  }
  if (section === CommunitySection.BUGS.value) {
    return { screen: "bugForum" };
  }
  if (section === CommunitySection.IDEAS.value) {
    return { screen: "ideaForum" };
  }
  if (section === CommunitySection.META.value) {
    return { screen: "community", communityMeta: true };
  }
  return { screen: "community" };
}
