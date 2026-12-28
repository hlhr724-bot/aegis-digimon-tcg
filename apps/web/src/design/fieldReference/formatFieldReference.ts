export function formatFieldReference(permanentId: string): string {
  return `#${permanentId.replace(/^(?:scenario-)?seed-perm-/, "S").replace(/^perm-/, "")}`;
}
