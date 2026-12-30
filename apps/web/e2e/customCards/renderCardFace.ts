import type { CustomCardFacts } from "@aegis/shared/customCards/CustomCardFacts";
import type { Page } from "@playwright/test";

type FaceParams = { facts: CustomCardFacts; setName: string; setCode: string; cardNumber: number };
type FaceModule = { exportCustomCardFace: (input: FaceParams & { artMode: "none" }) => Promise<Blob> };
type Params = FaceParams & { page: Page };

export async function renderCardFace({ page, ...face }: Params): Promise<Buffer> {
  const bytes = await page.evaluate(async (input) => {
    const modulePath = "/src/customCards/face/exportCustomCardFace.ts";
    const { exportCustomCardFace } = (await import(modulePath)) as FaceModule;
    const image = await exportCustomCardFace({ ...input, artMode: "none" });
    return Array.from(new Uint8Array(await image.arrayBuffer()));
  }, face);
  return Buffer.from(bytes);
}
