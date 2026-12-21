import { formatCairoTime } from "../lib/ranking";

interface StaleBannerProps {
  lastUpdatedAt: string | null;
}

export function StaleBanner({ lastUpdatedAt }: StaleBannerProps) {
  return (
    <div className="aa-stale" role="status" aria-live="polite">
      <span className="aa-stale__dot" aria-hidden="true" />
      <span className="aa-stale__text">
        Showing last saved standings
        {lastUpdatedAt ? ` · Last updated ${formatCairoTime(lastUpdatedAt)}` : ""}
        {" · Reconnecting…"}
      </span>
    </div>
  );
}
