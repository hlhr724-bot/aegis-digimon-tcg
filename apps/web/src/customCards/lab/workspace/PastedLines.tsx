type Props = { title: string; lines: readonly string[] };

export function PastedLines({ title, lines }: Props) {
  return lines.length === 0 ? null : (
    <details className="cc-pasted-lines">
      <summary>{title}</summary>
      <ul>
        {lines.map((line, index) => (
          <li key={index}>{line}</li>
        ))}
      </ul>
    </details>
  );
}
