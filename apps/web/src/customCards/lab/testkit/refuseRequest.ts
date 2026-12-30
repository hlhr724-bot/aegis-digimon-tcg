import type { CustomCardsError } from "@aegis/shared/customCards/CustomCardsError";

export function refuseRequest(error: CustomCardsError): Response {
  return new Response(JSON.stringify({ error }), { status: 400 });
}
