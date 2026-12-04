import Link from "@/components/link";

export function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="brand">
      <span className="brand-mark" aria-hidden="true">R</span>
      <span>Riyaz Tracker<small>Sound of Muses Academy</small></span>
    </Link>
  );
}

export function Stars({ n, of = 3, size }: { n: number; of?: number; size?: "lg" }) {
  return (
    <span className={`stars${size === "lg" ? " stars-lg" : ""}`} role="img" aria-label={`${n} of ${of} stars`}>
      {Array.from({ length: of }, (_, i) => <span key={i} className={`star${i < n ? " on" : ""}`} aria-hidden="true">★</span>)}
    </span>
  );
}
