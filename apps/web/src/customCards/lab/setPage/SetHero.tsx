import type { Ref } from "react";
import type { CustomSetPage } from "@aegis/shared/customCards/CustomSetContracts";
import { CustomSetVisibility } from "@aegis/shared/customCards/CustomSetVisibility";
import { customCardsApi } from "@/customCards/api/customCardsApi";
import { SetVersionTag } from "@/customCards/components/SetVersionTag";
import { SetVisibilityBadge } from "@/customCards/components/SetVisibilityBadge";
import type { CustomCardsScreenProps } from "@/customCards/CustomCardsScreenProps";
import { SetGlyph } from "@/customCards/glyph/SetGlyph";
import { ActionError } from "@/customCards/lab/shared/ActionError";
import { formatLabDate } from "@/customCards/lab/shared/formatLabDate";
import { SetCover } from "@/customCards/lab/shared/SetCover";
import { useAction } from "@/customCards/lab/shared/useAction";
import { customCardsRoutes } from "@/customCards/navigation/customCardsRoutes";
import { Icons } from "@/design/icons";
import { Button } from "@/design/primitives";
import { useTranslation } from "@/i18n/useTranslation";
import { CopyLinkButton } from "@/screens/CopyLinkButton";
import "@/customCards/lab/setPage/setPage.css";

type Props = Pick<CustomCardsScreenProps, "navigate"> & {
  page: CustomSetPage;
  titleRef: Ref<HTMLHeadingElement>;
  runSignedIn: (work: () => void) => void;
  onChanged: (message: string) => Promise<void>;
};

export function SetHero({ page, titleRef, navigate, runSignedIn, onChanged }: Props) {
  const { t, locale } = useTranslation();
  const { isPending, error, run } = useAction();
  const {
    setId,
    name,
    colors,
    iconImageHash,
    authorName,
    description,
    latestBuild,
    visibility,
    isOwner,
    canCopy,
    libraryBuild,
    builds,
  } = page;
  const latestVersion = latestBuild.version ?? latestBuild.build;
  const isAdded = libraryBuild !== null && !isOwner;
  const addedVersion = builds.find(({ build }) => build === libraryBuild)?.version ?? libraryBuild ?? latestVersion;
  const isShared = visibility !== CustomSetVisibility.DRAFT.value;

  const addSet = (message: string) =>
    runSignedIn(
      () =>
        void run(async () => {
          await customCardsApi.addToLibrary({ setId });
          await onChanged(message);
        }),
    );
  const removeSet = () =>
    void run(async () => {
      await customCardsApi.removeFromLibrary({ setId });
      await onChanged(t("cardLab.set.removed", { name }));
    });

  const copySet = () =>
    runSignedIn(
      () =>
        void run(async () => {
          const copy = await customCardsApi.copySet({ setId });
          navigate(customCardsRoutes.setWorkspace({ setId: copy.setId }));
        }),
    );

  return (
    <header className="cc-set-hero">
      <SetCover set={page} />
      <div className="cc-set-hero__copy">
        <div className="cc-set-hero__marks">
          <span className="cc-set-hero__custom">{t("customCards.mark.custom")}</span>
          <SetVisibilityBadge visibility={visibility} />
          <SetVersionTag build={latestBuild} locked />
        </div>
        <div className="cc-set-hero__title">
          <SetGlyph name={name} colors={colors} iconImageHash={iconImageHash} size="large" />
          <div>
            <h1 ref={titleRef} tabIndex={-1}>
              {name}
            </h1>
            <p>
              <span>{t("customCards.set.byAuthor", { author: authorName })}</span>
              <span>
                {t("customCards.set.updated", { date: formatLabDate({ timestamp: latestBuild.createdAt, locale }) })}
              </span>
            </p>
          </div>
        </div>
        {description ? <p className="cc-set-hero__summary">{description}</p> : null}
        <div className="cc-set-hero__actions">
          {isOwner ? (
            <Button icon={Icons.Pencil} onClick={() => navigate(customCardsRoutes.setWorkspace({ setId }))}>
              {t("cardLab.set.edit")}
            </Button>
          ) : null}
          {!isOwner && !isAdded ? (
            <Button
              icon={Icons.Plus}
              disabled={isPending}
              onClick={() => addSet(t("cardLab.set.addedToast", { name }))}
            >
              {t("customCards.action.addSet")}
            </Button>
          ) : null}
          <Button
            variant={isAdded ? "primary" : "secondary"}
            icon={Icons.Cards}
            onClick={() => runSignedIn(() => navigate(customCardsRoutes.newDeck({ setId })))}
          >
            {t("customCards.action.buildDeck")}
          </Button>
          <Button variant="secondary" icon={Icons.Swords} onClick={() => navigate(customCardsRoutes.play({ setId }))}>
            {t("customCards.action.play")}
          </Button>
          {canCopy ? (
            <Button variant="secondary" icon={Icons.Copy} disabled={isPending} onClick={copySet}>
              {t("cardLab.copy.action")}
            </Button>
          ) : null}
          {isShared ? <CopyLinkButton route={customCardsRoutes.setPage({ setId })} /> : null}
        </div>
        {isAdded ? (
          <div className="cc-set-hero__added">
            <Icons.CircleCheck size={16} />
            <p>{t("cardLab.set.added", { version: addedVersion })}</p>
            {libraryBuild === latestBuild.build ? null : (
              <Button
                variant="secondary"
                size="sm"
                disabled={isPending}
                onClick={() => addSet(t("cardLab.set.updated", { version: latestVersion }))}
              >
                {t("cardLab.set.updateTo", { version: latestVersion })}
              </Button>
            )}
            <Button variant="ghost" size="sm" disabled={isPending} onClick={removeSet}>
              {t("cardLab.set.remove")}
            </Button>
          </div>
        ) : null}
        <ActionError error={error} />
      </div>
    </header>
  );
}
