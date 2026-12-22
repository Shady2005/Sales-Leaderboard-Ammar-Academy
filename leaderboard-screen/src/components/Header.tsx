import logoSrc from "../assets/logo-ammar-academy.png";
import { formatCairoTime, formatPeriod } from "../lib/ranking";
import type { Period } from "../types";

interface HeaderProps {
  period: Period | null;
  generatedAt: string | null;
  showSoundToggle?: boolean;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
}

export function Header({
  period,
  generatedAt,
  showSoundToggle = false,
  soundEnabled = false,
  onToggleSound,
}: HeaderProps) {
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
          {showSoundToggle && onToggleSound && (
            <button
              type="button"
              className={`aa-sound-btn${soundEnabled ? " aa-sound-btn--on" : ""}`}
              onClick={onToggleSound}
              aria-pressed={soundEnabled}
              aria-label={soundEnabled ? "Mute celebration sounds" : "Enable celebration sounds"}
              title={soundEnabled ? "Sound on — click to mute" : "Sound off — click to enable"}
            >
              {soundEnabled ? (
                <svg viewBox="0 0 24 24" className="aa-sound-btn__icon" aria-hidden="true">
                  <path
                    d="M4 9v6h4l5 4V5L8 9H4Z"
                    fill="currentColor"
                  />
                  <path
                    d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" className="aa-sound-btn__icon" aria-hidden="true">
                  <path
                    d="M4 9v6h4l5 4V5L8 9H4Z"
                    fill="currentColor"
                  />
                  <path
                    d="M16 9l5 6M21 9l-5 6"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                </svg>
              )}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
