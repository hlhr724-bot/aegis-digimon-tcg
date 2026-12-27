import type { Cost } from "@aegis/shared/effects/ir/predicates/costs";

export const trashTopOrBottomSecurityCost: Cost = {
  kind: "trash",
  optional: true,
  target: {
    filter: { controller: "mine", zone: "security", position: "top" },
    orFilters: [{ controller: "mine", zone: "security", position: "bottom" }],
    count: 1,
  },
  raw: "By trashing your top or bottom security card",
};
