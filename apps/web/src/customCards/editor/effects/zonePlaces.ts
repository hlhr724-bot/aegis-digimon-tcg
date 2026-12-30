import type { ZoneRef } from "@aegis/shared/effects/ir/filters/zones";
import type { TranslationKey } from "@/i18n/translationTypes";

type ZonePlaces = { zone: ZoneRef; labelKey: TranslationKey; places: readonly string[] };

export const zonePlaces: readonly ZonePlaces[] = [
  {
    zone: "battleArea",
    labelKey: "customCards.editor.part.zoneBattleArea",
    places: [
      "Delete.target",
      "Digivolve.target",
      "GainKeyword.target",
      "GainCustomKeyword.target",
      "ModifyDP.target",
      "Replacement.sourceFilter",
      "Restrict.target",
      "Return.target",
      "SelectBind.target",
      "SubTrigger.sourceFilter",
      "Suspend.target",
      "Unsuspend.target",
      "opponentHas.filter",
      "youHave.filter",
      "youHaveNone.filter",
    ],
  },
  {
    zone: "hand",
    labelKey: "customCards.editor.part.zoneHand",
    places: [
      "Digivolve.into",
      "Link.target",
      "PlaceUnder.target",
      "PlayWithoutCost.target",
      "Trash.target",
      "UseOptionWithoutCost.filter",
      "place.target",
      "trash.target",
    ],
  },
  {
    zone: "trash",
    labelKey: "customCards.editor.part.zoneTrash",
    places: [
      "Digivolve.into",
      "Link.target",
      "PlaceUnder.target",
      "PlayWithoutCost.target",
      "Return.target",
      "UseOptionWithoutCost.filter",
      "place.target",
      "return.target",
      "youHave.filter",
    ],
  },
  {
    zone: "security",
    labelKey: "customCards.editor.part.zoneSecurity",
    places: ["Trash.target", "trash.target", "youHave.filter", "youHaveNone.filter"],
  },
];
