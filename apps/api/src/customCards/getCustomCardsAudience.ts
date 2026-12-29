import { CustomCardsAudience } from "@aegis/shared/customCards/CustomCardsAudience";

export function getCustomCardsAudience(environment: NodeJS.ProcessEnv = process.env): CustomCardsAudience {
  const configured = environment.AEGIS_CUSTOM_CARDS ?? CustomCardsAudience.EVERYONE.value;
  const audience = Object.values(CustomCardsAudience).find(({ value }) => value === configured);
  return audience?.value ?? CustomCardsAudience.OFF.value;
}
