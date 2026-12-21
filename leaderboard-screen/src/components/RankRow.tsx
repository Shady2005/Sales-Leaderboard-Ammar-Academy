import { hasArabic } from "../lib/ranking";
import type { RankedAgent } from "../types";
import { AgentAvatar } from "./AgentAvatar";
import { AnimatedCount } from "./AnimatedCount";
import { CountBar } from "./CountBar";
import { MovementArrow } from "./MovementArrow";

interface RankRowProps {
  agent: RankedAgent;
  leaderCount: number;
  isOvertaking: boolean;
}

export function RankRow({ agent, leaderCount, isOvertaking }: RankRowProps) {
  const isArabic = hasArabic(agent.name);

  return (
    <li
      data-agent-id={agent.id}
      data-overtaking={isOvertaking ? "true" : "false"}
      className={`aa-rank-row${isOvertaking ? " aa-rank-row--overtaking" : ""}`}
    >
      <span className={`aa-rank-row__badge${isOvertaking ? " aa-rank-row__badge--overtaking" : ""}`}>
        #{agent.rank}
      </span>

      <AgentAvatar
        name={agent.name}
        photoUrl={agent.photo_url}
        variant="row"
        overtaking={isOvertaking}
      />

      <div
        className={`aa-rank-row__name${isArabic ? " aa-rank-row__name--rtl" : ""}`}
        dir={isArabic ? "rtl" : "ltr"}
      >
        {agent.name}
      </div>

      <CountBar count={agent.sales_count} leaderCount={leaderCount} />

      <div className="aa-rank-row__metric">
        <AnimatedCount value={agent.sales_count} className="aa-rank-row__count" />
        <span className="aa-rank-row__label">sales</span>
      </div>

      <MovementArrow change={agent.rank_change} />
    </li>
  );
}
