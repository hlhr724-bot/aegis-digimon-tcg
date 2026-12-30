type TemplateKeyParts = { timing: string; hasLabels: boolean; body: string };

const timingPart = /^\w+:((?:\[(?!\*)[^\]]*\])*)/;

export function splitTemplateKey(templateKey: string): TemplateKeyParts {
  const [timing = "", labels = ""] = timingPart.exec(templateKey) ?? [];
  return { timing, hasLabels: labels !== "", body: templateKey.slice(timing.length) };
}
