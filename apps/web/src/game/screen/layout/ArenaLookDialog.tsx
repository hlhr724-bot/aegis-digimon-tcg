import { useId, type ReactNode } from "react";
import { Tabs } from "radix-ui";
import type { ArenaDeckColors } from "@/design/arenaPalette";
import { setDarkMode, useDarkMode } from "@/design/darkMode";
import { Icons, type IconComponent } from "@/design/icons";
import { InterfaceThemePicker } from "@/design/InterfaceThemePicker";
import { Dialog } from "@/design/primitives";
import { BoardStyleSettings } from "@/game/arena3d/boardStyle/BoardStyleSettings";
import { DeviceHandoffSettings } from "@/game/handoff/DeviceHandoffSettings";
import { ArenaAudioSettings } from "@/game/screen/layout/ArenaAudioSettings";
import { ArenaBoardSettings } from "@/game/screen/layout/ArenaBoardSettings";
import { ArenaGameplaySettings } from "@/game/screen/layout/ArenaGameplaySettings";
import { ArenaNoticeSettings } from "@/game/screen/layout/ArenaNoticeSettings";
import type { TranslationKey } from "@/i18n/translationTypes";
import { useTranslation } from "@/i18n/useTranslation";

type ArenaLookDialogParams = {
  deckColors: ArenaDeckColors;
  onClose: () => void;
  handoffUrl?: string;
};

type MatchSettingsTab = {
  id: string;
  labelKey: TranslationKey;
  icon: IconComponent;
  content: ReactNode;
};

export function ArenaLookDialog({ deckColors, onClose, handoffUrl }: ArenaLookDialogParams) {
  const { t } = useTranslation();
  const titleId = useId();
  const themeTitleId = useId();
  const dark = useDarkMode();
  const tabs: readonly MatchSettingsTab[] = [
    {
      id: "board",
      labelKey: "redesign.arena.board.title",
      icon: Icons.LayoutGrid,
      content: <ArenaBoardSettings />,
    },
    {
      id: "notices",
      labelKey: "redesign.arena.settings.notices",
      icon: Icons.Bell,
      content: <ArenaNoticeSettings />,
    },
    {
      id: "gameplay",
      labelKey: "settings.sectionGameplay",
      icon: Icons.Swords,
      content: (
        <>
          {handoffUrl ? <DeviceHandoffSettings url={handoffUrl} /> : null}
          <ArenaGameplaySettings />
        </>
      ),
    },
    {
      id: "sound",
      labelKey: "redesign.arena.audio.title",
      icon: Icons.Music,
      content: <ArenaAudioSettings />,
    },
    {
      id: "appearance",
      labelKey: "settings.sectionAppearance",
      icon: Icons.Palette,
      content: (
        <>
          <section aria-labelledby={themeTitleId}>
            <h3 id={themeTitleId} className="aegis-sr-only">
              {t("redesign.shell.theme.title")}
            </h3>
            <InterfaceThemePicker dark={dark} onToggleDark={setDarkMode} deckColors={deckColors} />
          </section>
          <BoardStyleSettings deckColors={deckColors} />
        </>
      ),
    },
  ];
  return (
    <Dialog className="game-arena-look-dialog" labelledBy={titleId} onClose={onClose}>
      <header className="aegis-dialog__header game-arena-look-dialog__header">
        <div>
          <h2 id={titleId}>{t("redesign.arena.look.title")}</h2>
          <p>{t("redesign.arena.look.description")}</p>
        </div>
        <button
          type="button"
          className="aegis-dialog__close"
          data-arena-cancel
          onClick={onClose}
          aria-label={t("common.close")}
        >
          <Icons.X size={18} />
        </button>
      </header>
      <Tabs.Root className="game-arena-look-dialog__body" defaultValue="board">
        <Tabs.List className="game-arena-look-dialog__tabs" aria-labelledby={titleId}>
          {tabs.map((tab) => (
            <Tabs.Trigger key={tab.id} className="game-arena-look-dialog__tab" value={tab.id}>
              <tab.icon size={18} aria-hidden="true" />
              <span>{t(tab.labelKey)}</span>
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        {tabs.map((tab) => (
          <Tabs.Content key={tab.id} className="game-arena-look-dialog__panel" value={tab.id}>
            {tab.content}
          </Tabs.Content>
        ))}
      </Tabs.Root>
    </Dialog>
  );
}
