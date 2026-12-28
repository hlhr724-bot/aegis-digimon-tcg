import manifest from "./musicManifest.json" with { type: "json" };

// Keep the first three storage identities so existing preferences select their replacements.
export const MUSIC_TRACKS = ["digitalBattle", "digitalAscent", "warmDrive", "cipher", "bolero"] as const;
export type MusicTrack = (typeof MUSIC_TRACKS)[number];
export const RANDOM_MUSIC_CHOICE = "random";
export const MUSIC_CHOICES = [...MUSIC_TRACKS, RANDOM_MUSIC_CHOICE] as const;
export type MusicChoice = (typeof MUSIC_CHOICES)[number];
export const DEFAULT_MUSIC_TRACK: MusicTrack = "digitalBattle";
export const MUSIC_TRACK_CREDITS = manifest.tracks;

export const MUSIC_TRACK_URLS: Record<MusicTrack, string> = {
  digitalBattle: manifest.tracks.digitalBattle.url,
  digitalAscent: manifest.tracks.digitalAscent.url,
  warmDrive: manifest.tracks.warmDrive.url,
  cipher: manifest.tracks.cipher.url,
  bolero: manifest.tracks.bolero.url,
};
export const MUSIC_URL = MUSIC_TRACK_URLS[DEFAULT_MUSIC_TRACK];

export const isMusicTrack = (value: unknown): value is MusicTrack =>
  typeof value === "string" && (MUSIC_TRACKS as readonly string[]).includes(value);

export const MUSIC_CHOICE_LABEL_KEYS = {
  digitalBattle: "settings.musicTrackShortcuts",
  digitalAscent: "settings.musicTrackElectric",
  warmDrive: "settings.musicTrackOutThere",
  cipher: "settings.musicTrackCipher",
  bolero: "settings.musicTrackBolero",
  random: "settings.musicTrackRandom",
} as const satisfies Record<MusicChoice, string>;
