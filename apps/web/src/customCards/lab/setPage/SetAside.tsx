import type { CustomSetPage } from "@aegis/shared/customCards/CustomSetContracts";
import { CustomPlayMode } from "@aegis/shared/customCards/CustomPlayMode";
import { FanMadeNotice } from "@/customCards/components/FanMadeNotice";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { formatLabDate } from "@/customCards/lab/shared/formatLabDate";
import { LabLink } from "@/customCards/lab/shared/LabLink";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import { Icons } from "@/design/icons";
import { Button, Panel } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import "@/customCards/lab/setPage/setPage.css";

type Props = Pick<CustomCardsScreenProps, "navigate"> & { page: CustomSetPage; onReport?: () => void };

export function SetAside({ page: { setId, lastPlayedAt, latestBuild }, navigate, onReport }: Props) {
  const { t, locale } = useTranslation();
  const { cardCount, manualCount } = latestBuild;
  const scriptedCount = cardCount - manualCount;
  const privateMode = manualCount > 0 ? CustomPlayMode.PRIVATE_MANUAL.value : CustomPlayMode.PRIVATE_AUTOMATIC.value;
  const places = [
    {
      icon: Icons.Swords,
      title: t("customCards.name.customQueue"),
      body:
        lastPlayedAt === null
          ? t("customCards.queue.setNotPlayed")
          : t("customCards.queue.setLastPlayed", { date: formatLabDate({ timestamp: lastPlayedAt, locale }) }),
      mode: CustomPlayMode.QUEUE.value,
      action: t("cardLab.set.queue"),
    },
    {
      icon: Icons.Bot,
      title: t("customCards.name.bot"),
      body: t("cardLab.set.botBody"),
      mode: CustomPlayMode.BOT.value,
      action: t("customCards.action.play"),
    },
    {
      icon: Icons.Lock,
      title: t("customCards.name.privateRoom"),
      body: t("cardLab.set.roomBody"),
      mode: privateMode,
      action: t("cardLab.set.create"),
    },
  ];
  return (
    <aside className="cc-set-aside">
      <Panel className="cc-play-places">
        <h2>{t("cardLab.set.whereToPlay")}</h2>
        <ul>
          {places.map(({ icon: Icon, title, body, mode, action }) => (
            <li key={mode}>
              <Icon size={20} />
              <div>
                <b>{title}</b>
                <span>{body}</span>
              </div>
              <LabLink
                className="cc-text-link"
                label={`${action}: ${title}`}
                route={customCardsRoutes.play({ setId, mode })}
                navigate={navigate}
              >
                {action}
              </LabLink>
            </li>
          ))}
        </ul>
        <p>{t("customCards.notice.onlyCustom")}</p>
      </Panel>
      <section className="cc-set-scripts">
        <h2>{t("cardLab.set.scriptsTitle")}</h2>
        <div aria-hidden="true">
          {Array.from({ length: cardCount }, (_, index) => (
            <i key={index} data-manual={index >= scriptedCount || undefined} />
          ))}
        </div>
        <p>
          {manualCount === 0
            ? t("cardLab.set.scriptsAll")
            : t(manualCount === 1 ? "cardLab.set.scriptsMixedOne" : "cardLab.set.scriptsMixedOther", {
                scripted: scriptedCount,
                count: manualCount,
              })}
        </p>
      </section>
      <footer>
        <FanMadeNotice />
        {onReport ? (
          <Button variant="ghost" size="sm" icon={Icons.Flag} onClick={onReport}>
            {t("customCards.report.reportSet")}
          </Button>
        ) : null}
      </footer>
    </aside>
  );
}
