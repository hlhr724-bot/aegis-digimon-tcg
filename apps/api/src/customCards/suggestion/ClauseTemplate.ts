export type ClauseValue = string | number;

export interface ClauseTemplate {
  template: string;
  values: ClauseValue[];
}
