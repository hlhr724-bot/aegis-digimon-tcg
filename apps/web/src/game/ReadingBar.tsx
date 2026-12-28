type ReadingBarProps = { className: string; remainingMs: number };

export function ReadingBar({ className, remainingMs }: ReadingBarProps) {
  return (
    <span className={`reading-bar ${className}`} style={{ animationDuration: `${remainingMs}ms` }} aria-hidden="true" />
  );
}
