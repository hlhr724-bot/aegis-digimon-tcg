export interface CustomCardScriptProblem {
  path: (string | number)[];
  code: string;
  suggestion?: string;
  line?: number;
}
