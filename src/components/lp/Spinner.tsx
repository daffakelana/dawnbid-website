/** Eight spokes that turn one step at a time: work in progress. */
export function Spinner() {
  return (
    <svg className="ln-spin" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      {Array.from({ length: 8 }, (_, i) => (
        <path key={i} d="M8 1.5v3.2" transform={`rotate(${i * 45} 8 8)`} opacity={0.2 + i * 0.114} />
      ))}
    </svg>
  );
}
