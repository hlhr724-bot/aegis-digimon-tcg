import { defaultCustomCardArtCrop } from "@/customCards/face/defaultCustomCardArtCrop";
import type { CustomCardArtCrop } from "@/customCards/face/CustomCardArtCrop";
import type { CustomCardFaceCommand, FaceFill } from "@/customCards/face/CustomCardFaceCommand";
import { CustomCardFaceCommandKind } from "@/customCards/face/CustomCardFaceCommandKind";
import type { CustomCardFrameLayers } from "@/customCards/face/CustomCardFrameLayers";
import { formatFaceFont } from "@/customCards/face/formatFaceFont";
import { getArtSourceBox } from "@/customCards/face/getArtSourceBox";

type Params = {
  context: CanvasRenderingContext2D;
  commands: readonly CustomCardFaceCommand[];
  scale: number;
  art: ImageBitmap | null;
  crop: CustomCardArtCrop;
  frameLayers?: CustomCardFrameLayers;
};

function createFillStyle(context: CanvasRenderingContext2D, fill: FaceFill): string | CanvasGradient {
  if (typeof fill === "string") {
    return fill;
  }
  const gradient =
    "line" in fill
      ? context.createLinearGradient(...fill.line)
      : context.createRadialGradient(...fill.center, 0, ...fill.center, fill.radius);
  for (const [offset, color] of fill.stops) {
    gradient.addColorStop(offset, color);
  }
  return gradient;
}

export function paintCustomCardFace({ context, commands, scale, art, crop, frameLayers }: Params): void {
  context.setTransform(scale, 0, 0, scale, 0, 0);
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.textBaseline = "alphabetic";
  context.lineJoin = "round";
  for (const command of commands) {
    switch (command.kind) {
      case CustomCardFaceCommandKind.RECT.value:
        context.fillStyle = createFillStyle(context, command.fill);
        context.fillRect(command.x, command.y, command.width, command.height);
        break;
      case CustomCardFaceCommandKind.PATH.value: {
        const path = new Path2D(command.path);
        if (command.fill) {
          context.fillStyle = createFillStyle(context, command.fill);
          context.fill(path);
        }
        if (command.stroke) {
          context.strokeStyle = createFillStyle(context, command.stroke);
          context.lineWidth = command.strokeWidth ?? 1;
          context.stroke(path);
        }
        break;
      }
      case CustomCardFaceCommandKind.IMAGE.value:
        if (art) {
          const source = getArtSourceBox({
            image: art,
            slot: command,
            crop: command.isInherited ? (crop.inherited ?? defaultCustomCardArtCrop) : crop,
          });
          context.drawImage(
            art,
            source.x,
            source.y,
            source.width,
            source.height,
            command.x,
            command.y,
            command.width,
            command.height,
          );
        }
        break;
      case CustomCardFaceCommandKind.LAYER.value: {
        const layer = frameLayers?.get(command.layer);
        if (!layer) {
          break;
        }
        const { source } = command;
        context.save();
        if (command.clipPath) {
          context.clip(new Path2D(command.clipPath));
        }
        context.drawImage(
          layer,
          source.x * layer.width,
          source.y * layer.height,
          source.width * layer.width,
          source.height * layer.height,
          command.x,
          command.y,
          command.width,
          command.height,
        );
        context.restore();
        break;
      }
      case CustomCardFaceCommandKind.TEXT.value:
        context.save();
        context.translate(command.x, command.y);
        if (command.isSideways) {
          context.rotate(Math.PI / 2);
        }
        context.font = formatFaceFont(command.font);
        context.textAlign = command.align;
        if (command.stroke) {
          context.strokeStyle = command.stroke;
          context.lineWidth = command.strokeWidth ?? 1;
          context.strokeText(command.text, 0, 0);
        }
        context.fillStyle = command.fill;
        context.fillText(command.text, 0, 0);
        context.restore();
        break;
    }
  }
}
