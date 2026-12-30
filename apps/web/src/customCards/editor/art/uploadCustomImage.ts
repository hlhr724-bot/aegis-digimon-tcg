import { customCardsApi } from "@/customCards/api/customCardsApi";

type Params = { setId: string; image: Blob };

export async function uploadCustomImage({ setId, image }: Params): Promise<string> {
  const { hash } = await customCardsApi.uploadImage({ setId, request: new Uint8Array(await image.arrayBuffer()) });
  return hash;
}
