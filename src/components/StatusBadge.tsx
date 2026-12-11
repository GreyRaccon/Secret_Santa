export function StatusBadge({ ready }: { ready: boolean }) {
  return ready ? (
    <span className="badge bg-green-100 text-green-800">Готов</span>
  ) : (
    <span className="badge bg-amber-100 text-amber-800">Собирает вишлист</span>
  );
}
