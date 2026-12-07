// Photo de profil ronde, avec les initiales si pas de photo.
export function Avatar({ url, name, size = 40, className = "" }: { url?: string | null; name?: string | null; size?: number; className?: string }) {
  const initials = (name ?? "?")
    .split(" ")
    .filter(Boolean)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const style = { width: size, height: size, fontSize: Math.round(size * 0.38) };
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt={name ?? "Photo de profil"} style={style} className={`shrink-0 rounded-full object-cover ring-2 ring-night-600 ${className}`} />;
  }
  return (
    <span style={style} className={`flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-arrow-600 font-display font-bold text-white ${className}`}>
      {initials}
    </span>
  );
}
