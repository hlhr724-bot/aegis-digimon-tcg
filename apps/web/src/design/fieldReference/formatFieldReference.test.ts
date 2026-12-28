import { expect, it } from "vitest";
import { formatFieldReference } from "@/design/fieldReference/formatFieldReference";

it("keeps cards laid by a practice apart from cards played later, without the internal id", () => {
  expect(formatFieldReference("perm-48")).toBe("#48");
  expect(formatFieldReference("scenario-seed-perm-48")).toBe("#S48");
});
