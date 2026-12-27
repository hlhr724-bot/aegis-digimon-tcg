import type { RankedStanding } from "@aegis/shared/ranked/RankedContracts";
import { useTranslation } from "@/i18n/useTranslation";

type RankedRecordValueProps = { standing: Pick<RankedStanding, "wins" | "losses" | "draws" | "bestOfRecords"> };

export function RankedRecordValue({ standing }: RankedRecordValueProps) {
  const { t } = useTranslation();
  return (
    <span className="ranked-record">
      {standing.wins} / {standing.losses} / {standing.draws}
      {standing.bestOfRecords?.map((record) => (
        <small className="ranked-record-split" key={record.bestOf}>
          {t(record.bestOf === 3 ? "lobby.format.bestOf3" : "lobby.format.bestOf1")}:{" "}
          <span>
            {record.wins} / {record.losses} / {record.draws}
          </span>
        </small>
      ))}
    </span>
  );
}
