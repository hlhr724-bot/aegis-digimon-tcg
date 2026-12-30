import { getCustomScriptRules } from "@aegis/shared/customCards/getCustomScriptRules";
import type { OwnCustomSet } from "@aegis/shared/customCards/CustomSetContracts";
import { validateCustomScriptText } from "@aegis/shared/customCards/script/validateCustomScriptText";
import type { Queryable } from "#api/db/migrator";

type Params = { database: Queryable; set: Pick<OwnCustomSet, "setId" | "cards" | "keywords"> };

export async function refreshCustomScriptProblems({ database, set }: Params): Promise<void> {
  const rules = getCustomScriptRules(set);
  for (const { cardNumber, script, scriptProblems } of set.cards) {
    if (script === null) {
      continue;
    }
    const validation = validateCustomScriptText(script, rules);
    const problems = JSON.stringify(validation.isValid ? [] : validation.problems);
    if (problems !== JSON.stringify(scriptProblems)) {
      await database.query("UPDATE custom_set_cards SET script_problems=$3 WHERE set_id=$1 AND card_number=$2", [
        set.setId,
        cardNumber,
        problems,
      ]);
    }
  }
}
