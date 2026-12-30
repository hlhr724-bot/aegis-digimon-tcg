import { useState, type FormEvent } from "react";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/play/customPlay.css";

type Props = Pick<CustomCardsScreenProps, "navigate">;

const ROOM_CODE_LENGTH = 6;

export function JoinRoomForm({ navigate }: Props) {
  const { t } = useTranslation();
  const [code, setCode] = useState("");

  function openRoom(event: FormEvent) {
    event.preventDefault();
    if (code.length === ROOM_CODE_LENGTH) {
      navigate(customCardsRoutes.play({ roomCode: code }));
    }
  }

  return (
    <form className="cc-play-room" onSubmit={openRoom}>
      <h2>{t("customCards.join.haveCode")}</h2>
      <div className="cc-play-join">
        <input
          className="aegis-field__control"
          aria-label={t("customCards.join.code")}
          placeholder={t("customCards.join.code")}
          value={code}
          maxLength={ROOM_CODE_LENGTH}
          autoCapitalize="characters"
          autoComplete="off"
          onChange={(event) => setCode(event.target.value.trim().toUpperCase())}
        />
        <Button type="submit" variant="secondary" disabled={code.length !== ROOM_CODE_LENGTH}>
          {t("customCards.join.open")}
        </Button>
      </div>
    </form>
  );
}
