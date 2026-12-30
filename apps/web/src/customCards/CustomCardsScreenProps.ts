import type { AppRoute } from "@/routes";

export type CustomCardsScreenProps = {
  signedIn: boolean;
  onSignIn: () => void;
  navigate: (route: AppRoute) => void;
};
