import type { CustomCardFaceCommand } from "@/customCards/face/CustomCardFaceCommand";
import { CustomCardFaceCommandKind } from "@/customCards/face/CustomCardFaceCommandKind";
import type { CustomCardFrameLayers } from "@/customCards/face/CustomCardFrameLayers";
import { decodeCustomArt } from "@/customCards/face/decodeCustomArt";

type Params = { commands: readonly CustomCardFaceCommand[] };

const layersByUrl = new Map<string, Promise<ImageBitmap>>();

function loadCachedLayer(url: string): Promise<ImageBitmap> {
  const cached = layersByUrl.get(url);
  if (cached) {
    return cached;
  }
  const loading = decodeCustomArt(url);
  layersByUrl.set(url, loading);
  loading.catch(() => layersByUrl.delete(url));
  return loading;
}

export async function loadCustomCardFrameLayers({ commands }: Params): Promise<CustomCardFrameLayers | null> {
  const names = new Set(
    commands.flatMap((command) => (command.kind === CustomCardFaceCommandKind.LAYER.value ? [command.layer] : [])),
  );
  try {
    const entries = await Promise.all(
      Array.from(names, async (name) => [name, await loadCachedLayer(`/custom-cards/frame/${name}.webp`)] as const),
    );
    return new Map(entries);
  } catch {
    return null;
  }
}
