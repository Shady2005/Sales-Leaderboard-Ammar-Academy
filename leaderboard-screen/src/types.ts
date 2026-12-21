export interface Period {
  start: string; // YYYY-MM-DD
  end: string; // YYYY-MM-DD
}

export interface AgentRecord {
  id: string;
  name: string;
  photo_url: string | null;
  sales_count: number;
  last_sale_at: string | null;
}

export interface LeaderboardPayload {
  period: Period;
  generated_at: string;
  agents: AgentRecord[];
}

export type RankChange = "up" | "down" | "same" | "new";

export interface RankedAgent extends AgentRecord {
  rank: number;
  previous_rank: number | null;
  rank_change: RankChange;
}
