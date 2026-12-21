import type { RankChange } from "../types";

interface MovementArrowProps {
  change: RankChange;
}

export function MovementArrow({ change }: MovementArrowProps) {
  if (change === "up") {
    return (
      <span className="aa-move aa-move--up" aria-label="Moved up">
        <svg viewBox="0 0 32 32" className="aa-move__icon" aria-hidden="true">
          <path d="M16 5 L28 24 L4 24 Z" fill="#F7931E" />
        </svg>
      </span>
    );
  }

  if (change === "down") {
    return (
      <span className="aa-move aa-move--down" aria-label="Moved down">
        <svg viewBox="0 0 32 32" className="aa-move__icon" aria-hidden="true">
          <path
            d="M16 26 L5 8 L27 8 Z"
            fill="none"
            stroke="#0E0F3B"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    );
  }

  return (
    <span className="aa-move aa-move--same" aria-label="No rank change">
      <svg viewBox="0 0 32 32" className="aa-move__icon" aria-hidden="true">
        <line
          x1="7"
          y1="16"
          x2="25"
          y2="16"
          stroke="#0E0F3B"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}
