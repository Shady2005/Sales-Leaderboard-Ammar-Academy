import logoSrc from "../assets/logo-ammar-academy.png";
import { formatCairoTime, formatPeriod } from "../lib/ranking";
import type { Period } from "../types";

interface HeaderProps {
  period: Period | null;
  generatedAt: string | null;
}

export function Header({ period, generatedAt }: HeaderProps) {
  return (
    <header className="aa-header">
      <div className="aa-header__logo-bay">
        <img
          className="aa-header__logo"
          src={logoSrc}
          alt="Ammar Academy"
          draggable={false}
        />
      </div>
      <div className="aa-header__accent" aria-hidden="true" />
      <div className="aa-header__bar">
        <h1 className="aa-header__title">Sales Leaderboard</h1>
        <div className="aa-header__meta">
          {period && (
            <div className="aa-header__period" aria-label="Sales month period">
              {formatPeriod(period)}
            </div>
          )}
          {generatedAt && (
            <div className="aa-header__updated" aria-label="Last updated time">
              Updated {formatCairoTime(generatedAt)}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
