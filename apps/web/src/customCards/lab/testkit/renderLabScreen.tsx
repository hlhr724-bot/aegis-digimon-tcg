import type { ReactNode } from "react";
import { render } from "@testing-library/react";
import { vi } from "vitest";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { I18nProvider } from "@/i18n/I18nProvider";

type Params = { signedIn: boolean; renderScreen: (props: CustomCardsScreenProps) => ReactNode };

export function renderLabScreen({ signedIn, renderScreen }: Params) {
  localStorage.setItem("aegis.locale", "en");
  const navigate = vi.fn<CustomCardsScreenProps["navigate"]>();
  const onSignIn = vi.fn<CustomCardsScreenProps["onSignIn"]>();
  render(<I18nProvider>{renderScreen({ signedIn, navigate, onSignIn })}</I18nProvider>);
  return { navigate, onSignIn };
}
