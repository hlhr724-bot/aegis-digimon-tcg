import { checkOfficialFormat } from "#api/customCards/formats/checkOfficialFormat";
import type { FormatCheck } from "#api/customCards/formats/FormatCheck";
import { listOfficialFormats } from "#api/customCards/formats/listOfficialFormats";
import { getSuggestionIndex } from "#api/customCards/suggestion/getSuggestionIndex";

type Params = { part: number; parts: number };

export async function checkOfficialFormats({ part, parts }: Params): Promise<FormatCheck[]> {
  const index = await getSuggestionIndex();
  const checks: FormatCheck[] = [];
  for (const [position, format] of listOfficialFormats(index).entries()) {
    if (position % parts === part - 1) {
      checks.push(await checkOfficialFormat({ index, format }));
    }
  }
  return checks;
}
