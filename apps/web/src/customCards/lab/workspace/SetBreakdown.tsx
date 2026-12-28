import { customCardFieldsByKind } from "@aegis/shared/customCards/customCardFieldsByKind";
import type { CustomSetCard } from "@aegis/shared/customCards/CustomSetContracts";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { CardColor, CardKind } from "@aegis/shared/schema/enums";
import { COLORS, colorKey } from "@/design/theme";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/lab/workspace/workspace.css";

type Props = { cards: readonly CustomSetCard[] };

type BreakdownRow = { label: string; count: number; color?: string };

const SET_COLORS = Object.values(CardColor).filter((color) => color !== CardColor.None);
const LEVELS = Array.from(
  { length: customCardLimits.digimonLevelMax - customCardLimits.digiEggLevel + 1 },
  (_, index) => customCardLimits.digiEggLevel + index,
);

export function SetBreakdown({ cards }: Props) {
  const { t } = useTranslation();
  const count = (matches: (facts: CustomSetCard["facts"]) => boolean) =>
    cards.filter(({ facts }) => matches(facts)).length;
  const groups: { title: string; rows: BreakdownRow[] }[] = [
    {
      title: t("cardLab.workspace.byColor"),
      rows: SET_COLORS.map((color) => ({
        label: t(`game.color.${color}`),
        count: count(({ colors }) => colors.includes(color)),
        color: COLORS[colorKey(color)].base,
      })),
    },
    {
      title: t("cardLab.workspace.byLevel"),
      rows: [
        ...LEVELS.map((level) => ({
          label: t("cardLab.workspace.level", { level }),
          count: count((facts) => facts.level === level),
        })),
        {
          label: t("customCards.editor.details.noLevel"),
          count: count(({ kind, level }) => customCardFieldsByKind[kind].includes("level") && level === undefined),
        },
      ],
    },
    {
      title: t("cardLab.workspace.byKind"),
      rows: Object.values(CardKind).map((kind) => ({
        label: t(`library.kind.${kind}`),
        count: count((facts) => facts.kind === kind),
      })),
    },
  ];
  const highestCount = Math.max(1, ...groups.flatMap(({ rows }) => rows.map((row) => row.count)));
  return (
    <section className="cc-breakdown">
      <h2>{t("cardLab.workspace.breakdown")}</h2>
      {groups.map(({ title, rows }) => (
        <section key={title}>
          <h3>{title}</h3>
          <dl>
            {rows
              .filter((row) => row.count > 0)
              .map((row) => (
                <div key={row.label}>
                  <dt>{row.label}</dt>
                  <dd>
                    <i style={{ width: `${(row.count / highestCount) * 88}%`, background: row.color }} />
                    <b>{row.count}</b>
                  </dd>
                </div>
              ))}
          </dl>
        </section>
      ))}
    </section>
  );
}
