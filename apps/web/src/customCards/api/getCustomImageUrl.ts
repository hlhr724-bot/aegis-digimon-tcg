import { buildCustomCardPath } from "@aegis/shared/customCards/buildCustomCardPath";
import { customCardRoutes } from "@aegis/shared/customCards/customCardRoutes";
import { accountApi } from "@/account/client";

export function getCustomImageUrl(hash: string): string {
  return `${accountApi.base}${buildCustomCardPath({ path: customCardRoutes.getImage.path, parameters: { hash } })}`;
}
