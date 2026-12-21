import { hasArabic } from "../lib/ranking";
import type { RankedAgent } from "../types";
import { AgentAvatar } from "./AgentAvatar";
import { AnimatedCount } from "./AnimatedCount";
import { MovementArrow } from "./MovementArrow";

interface PodiumProps {
  agents: readonly RankedAgent[];
  overtakingIds: ReadonlySet<string>;
  expanded?: boolean;
}

function PodiumCard({
  agent,
  position,
  hasLeaderSales,
  isOvertaking,
}: {
  agent: RankedAgent;
  position: 1 | 2 | 3;
  hasLeaderSales: boolean;
  isOvertaking: boolean;
}) {
  const isArabic = hasArabic(agent.name);
  const isFirst = position === 1;

  return (
    <article
      className={[
        "aa-podium-card",
        `aa-podium-card--rank-${position}`,
        isFirst && hasLeaderSales ? "aa-podium-card--champion" : "",
        isOvertaking ? "aa-podium-card--overtaking" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      aria-label={`Rank ${agent.rank}: ${agent.name}, ${agent.sales_count} sales`}
    >
      <div className="aa-podium-card__band" aria-hidden="true" />
      <div className="aa-podium-card__body">
        <div className="aa-podium-card__top">
          <span
            className={`aa-podium-card__rank${isFirst ? " aa-podium-card__rank--first" : ""}${isOvertaking && !isFirst ? " aa-podium-card__rank--overtaking" : ""}`}
          >
            #{agent.rank}
          </span>
          <AgentAvatar
            name={agent.name}
            photoUrl={agent.photo_url}
            variant={isFirst ? "podium-first" : "podium"}
            overtaking={isOvertaking}
          />
          <MovementArrow change={agent.rank_change} />
        </div>

        <h2
          className={`aa-podium-card__name${isFirst ? " aa-podium-card__name--first" : ""}`}
          dir={isArabic ? "rtl" : "ltr"}
        >
          {agent.name}
        </h2>

        <div className={`aa-podium-card__metric${isFirst ? " aa-podium-card__metric--first" : ""}`}>
          <AnimatedCount
            value={agent.sales_count}
            className={`aa-podium-card__count${isFirst ? " aa-podium-card__count--first" : ""}`}
          />
          <span className="aa-podium-card__label">sales</span>
        </div>
      </div>
    </article>
  );
}

export function Podium({ agents, overtakingIds, expanded = false }: PodiumProps) {
  if (agents.length === 0) return null;

  const hasLeaderSales = (agents[0]?.sales_count ?? 0) > 0;
  const countClass =
    agents.length === 1
      ? "aa-podium--one"
      : agents.length === 2
        ? "aa-podium--two"
        : "aa-podium--three";

  return (
    <section
      className={`aa-podium ${countClass}${expanded ? " aa-podium--expanded" : ""}`}
      aria-label="Top performers"
    >
      {agents.slice(0, 3).map((agent, index) => {
        const position = (index + 1) as 1 | 2 | 3;
        const isOvertaking = overtakingIds.has(agent.id);
        return (
          <div
            key={agent.id}
            data-agent-id={agent.id}
            data-overtaking={isOvertaking ? "true" : "false"}
            className={`aa-podium__slot aa-podium__slot--pos-${position}${isOvertaking ? " aa-podium__slot--elevated" : ""}`}
          >
            <PodiumCard
              agent={agent}
              position={position}
              hasLeaderSales={hasLeaderSales}
              isOvertaking={isOvertaking}
            />
          </div>
        );
      })}
    </section>
  );
}
