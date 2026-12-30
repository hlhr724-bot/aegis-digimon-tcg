import express, { type Request, type Response } from "express";
import { customCardLimits } from "@aegis/shared/customCards/customCardLimits";
import { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";
import { CustomCardsFailure } from "#api/customCards/CustomCardsFailure";

const readImage = express.raw({ type: ["image/png", "image/jpeg"], limit: customCardLimits.imageMaxBytes });

export function readCustomImageBody({ req, res }: { req: Request; res: Response }): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    readImage(req, res, (error?: unknown) => {
      if (isTooLargeError(error)) {
        reject(new CustomCardsFailure(CustomCardsError.IMAGE_TOO_LARGE.value));
      } else if (error || !Buffer.isBuffer(req.body)) {
        reject(new CustomCardsFailure(CustomCardsError.INVALID_IMAGE.value));
      } else {
        resolve(req.body);
      }
    });
  });
}

function isTooLargeError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "type" in error && error.type === "entity.too.large";
}
