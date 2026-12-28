type PathParameter<Path extends string> = Path extends `${string}:${infer Name}/${infer Rest}`
  ? Name | PathParameter<`/${Rest}`>
  : Path extends `${string}:${infer Name}`
    ? Name
    : never;

type Params<Path extends string> = {
  path: Path;
  parameters: Readonly<Record<PathParameter<Path> & string, string | number>>;
};

export function buildCustomCardPath<Path extends string>({ path, parameters }: Params<Path>): string {
  return path.replace(/:(\w+)/g, (_, name: PathParameter<Path> & string) => encodeURIComponent(parameters[name]));
}
