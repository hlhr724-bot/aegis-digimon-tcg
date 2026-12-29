export const AccountRole = {
  ADMIN: {
    name: "ADMIN",
    value: "admin",
    labelKey: "account.roles.admin",
    canAdminister: true,
    canOrganizeOfficialTournaments: true,
    canJudge: true,
    canTestCustomCards: true,
  },
  JUDGE: {
    name: "JUDGE",
    value: "judge",
    labelKey: "account.roles.judge",
    canAdminister: false,
    canOrganizeOfficialTournaments: false,
    canJudge: true,
    canTestCustomCards: false,
  },
  ORGANIZER: {
    name: "ORGANIZER",
    value: "organizer",
    labelKey: "account.roles.organizer",
    canAdminister: false,
    canOrganizeOfficialTournaments: true,
    canJudge: false,
    canTestCustomCards: false,
  },
  CUSTOM_CARDS_TESTER: {
    name: "CUSTOM_CARDS_TESTER",
    value: "custom_cards_tester",
    labelKey: "account.roles.customCardsTester",
    canAdminister: false,
    canOrganizeOfficialTournaments: false,
    canJudge: false,
    canTestCustomCards: true,
  },
} as const;

export type AccountRole = (typeof AccountRole)[keyof typeof AccountRole]["value"];

export type AccountRoleCapability =
  | "canAdminister"
  | "canOrganizeOfficialTournaments"
  | "canJudge"
  | "canTestCustomCards";
