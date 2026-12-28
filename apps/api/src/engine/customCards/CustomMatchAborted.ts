export class CustomMatchAborted extends Error {
  constructor() {
    super("Custom match ended by its safety limits");
  }
}
