import { CustomCardsAudience } from "@aegis/shared/customCards/CustomCardsAudience";

export function getCustomCardsAudience(environment: NodeJS.ProcessEnv = process.env): CustomCardsAudience {
  const audience = Object.values(CustomCardsAudience).find(({ value }) => value === environment.AEGIS_CUSTOM_CARDS);
  return audience?.value ?? CustomCardsAudience.OFF.value;
}
