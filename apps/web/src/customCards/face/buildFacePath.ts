import type { CustomCardFaceCommand } from "@/customCards/face/CustomCardFaceCommand";
import { CustomCardFaceCommandKind } from "@/customCards/face/CustomCardFaceCommandKind";

type Params = { path: string; fill: string };

export function buildFacePath({ path, fill }: Params): CustomCardFaceCommand {
  return { kind: CustomCardFaceCommandKind.PATH.value, path, fill };
}
