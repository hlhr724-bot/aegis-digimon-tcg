import { MUSIC_CHOICES, type MusicChoice } from "@/design/musicTracks";

export function isMusicChoice(value: unknown): value is MusicChoice {
  return MUSIC_CHOICES.some((choice) => choice === value);
}
