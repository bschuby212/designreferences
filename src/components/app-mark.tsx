/** Duotone canvas mark (same drawing as src/app/icon.svg). */
export function AppMark({ size = 32 }: { size?: number }) {
  const dots = [6, 16, 26].flatMap((cy) =>
    [6, 16, 26].filter((cx) => !(cx === 16 && cy === 16)).map((cx) => [cx, cy]),
  );
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden>
      <rect width="32" height="32" rx="8" fill="#16161a" />
      {dots.map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="1.1" fill="#fff" fillOpacity="0.28" />
      ))}
      <rect
        x="11.5"
        y="8.5"
        width="12"
        height="15"
        rx="2.5"
        fill="#fff"
        fillOpacity="0.38"
        transform="rotate(9 17.5 16)"
      />
      <rect x="8.5" y="9" width="12" height="15" rx="2.5" fill="#fff" />
    </svg>
  );
}
