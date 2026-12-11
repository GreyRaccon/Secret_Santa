export function Avatar({
  user, size = 48,
}: { user: { avatarFile: string | null; displayName: string | null }; size?: number }) {
  const name = user.displayName || "?";
  if (user.avatarFile) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={`/api/avatars/${user.avatarFile}`}
        alt={`Аватар: ${name}`}
        width={size}
        height={size}
        className="shrink-0 rounded-full border border-line bg-bg object-cover"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-brand/10 font-semibold text-brand"
      style={{ width: size, height: size, fontSize: size * 0.4 }}
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}
