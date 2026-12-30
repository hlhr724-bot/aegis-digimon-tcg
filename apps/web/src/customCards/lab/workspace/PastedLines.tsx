type Props = { title: string; lines: readonly string[]; isOpen?: boolean };

export function PastedLines({ title, lines, isOpen = false }: Props) {
  return lines.length === 0 ? null : (
    <details className="cc-pasted-lines" open={isOpen}>
      <summary>{title}</summary>
      <ul>
        {lines.map((line, index) => (
          <li key={index}>{line}</li>
        ))}
      </ul>
    </details>
  );
}
