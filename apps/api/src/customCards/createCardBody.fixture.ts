export type CardBody = {
  facts: object;
  artMode: string;
  artImageHash: string | null;
  faceImageHash: string | null;
  script: string | null;
};

export const customCardFacts = {
  name: "Tidemon",
  kind: "Option",
  colors: ["Blue"],
  playCost: 1,
  effectText: "[Main] Draw 1 card.",
  evoCosts: [],
  attributes: [],
  types: [],
};

export function createCardBody(changes: Partial<CardBody> = {}): CardBody {
  return { facts: customCardFacts, artMode: "none", artImageHash: null, faceImageHash: null, script: null, ...changes };
}
