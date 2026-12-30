import { accountStore } from "#api/accounts/runtime";
import { RankedArchetypeStore } from "#api/ranked/archetypes/RankedArchetypeStore";

export const rankedArchetypeStore = new RankedArchetypeStore(accountStore);
