import type { MouseEvent, ReactNode } from "react";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { pathForRoute, type AppRoute } from "@/routes";

type Props = Pick<CustomCardsScreenProps, "navigate"> & {
  route: AppRoute;
  className?: string;
  label?: string;
  children: ReactNode;
};

export function LabLink({ route, navigate, className, label, children }: Props) {
  function openRoute(event: MouseEvent) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    event.preventDefault();
    navigate(route);
  }
  return (
    <a className={className} href={pathForRoute(route)} aria-label={label} onClick={openRoute}>
      {children}
    </a>
  );
}
