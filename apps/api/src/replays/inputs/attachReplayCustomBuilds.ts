import type { CustomBuildPayload } from "@aegis/shared/customCards/CustomBuildContracts";
import { listMissingCustomBuilds } from "#api/replays/inputs/listMissingCustomBuilds";
import type { Queryable } from "#api/replays/inputs/tools/fetch";
import type { ReplayRecord } from "#api/replays/inputs/types";

type Params = { database: Queryable; record: ReplayRecord };

export async function attachReplayCustomBuilds({ database, record }: Params): Promise<ReplayRecord> {
  const customBuilds = [...(record.customBuilds ?? [])];
  for (const { setId, build } of listMissingCustomBuilds(record)) {
    const { rows } = await database.query("SELECT payload FROM custom_set_builds WHERE set_id=$1 AND build=$2", [
      setId,
      build,
    ]);
    if (rows[0] !== undefined) {
      const payload = JSON.parse(String(rows[0].payload)) as CustomBuildPayload;
      customBuilds.push({ ...payload, authorName: "" });
    }
  }
  return customBuilds.length === 0 ? record : { ...record, customBuilds };
}
