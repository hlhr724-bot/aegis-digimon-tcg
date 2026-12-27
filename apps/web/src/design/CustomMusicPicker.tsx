import { useId, useRef, useState } from "react";
import "./CustomMusicPicker.css";
import { useTranslation } from "../i18n";
import { Icons } from "./icons";
import { CustomMusicSlot } from "./CustomMusicSlot";
import { clearCustomMusic, setCustomMusicFile, unlockAudio, useCustomMusicName } from "./sound";

type CustomMusicPickerProps = { slot?: CustomMusicSlot };

export function CustomMusicPicker({ slot = CustomMusicSlot.MATCH.value }: CustomMusicPickerProps) {
  const { t } = useTranslation();
  const copy = slot === CustomMusicSlot.CLIMAX.value ? CustomMusicSlot.CLIMAX : CustomMusicSlot.MATCH;
  const id = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const name = useCustomMusicName(slot);
  const [error, setError] = useState(false);
  return (
    <div className="custom-music-picker">
      <div className="custom-music-picker__copy">
        <span id={`${id}-label`} className="custom-music-picker__label">
          {t(copy.labelKey)}
        </span>
        <small id={`${id}-help`}>{t(copy.descriptionKey)}</small>
      </div>
      <button
        type="button"
        className="custom-music-picker__choose"
        aria-labelledby={`${id}-choose ${id}-label`}
        aria-describedby={`${id}-help`}
        onClick={() => fileRef.current?.click()}
      >
        <Icons.Upload size={16} aria-hidden="true" />
        <span id={`${id}-choose`}>{t("settings.customMusicChoose")}</span>
      </button>
      <input
        ref={fileRef}
        id={id}
        type="file"
        hidden
        accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac"
        aria-labelledby={`${id}-label`}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) {
            unlockAudio();
            setError(!setCustomMusicFile(file, slot));
          }
          event.target.value = "";
        }}
      />
      {name ? (
        <div className="custom-music-picker__active">
          <output className="custom-music-picker__name">{name}</output>
          <button className="custom-music-picker__reset" type="button" onClick={() => clearCustomMusic(slot)}>
            {t(copy.clearKey)}
          </button>
        </div>
      ) : null}
      {error ? <p role="alert">{t("settings.customMusicError")}</p> : null}
    </div>
  );
}
