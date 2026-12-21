import boardSample from "../../../fixtures/board-sample.json";
import boardSampleNext from "../../../fixtures/board-sample-next.json";
import type { LeaderboardPayload } from "../types";

export type PreviewCase =
  | "default"
  | "few"
  | "twenty"
  | "long"
  | "zero"
  | "movement"
  | "stale"
  | "empty";

export interface FixtureScenario {
  payload: LeaderboardPayload | null;
  previousPayload?: LeaderboardPayload;
  stale?: boolean;
  label: string;
}

const samplePayload = boardSample as LeaderboardPayload;
const sampleNextPayload = boardSampleNext as LeaderboardPayload;

const TWENTY_AGENTS: LeaderboardPayload = {
  period: samplePayload.period,
  generated_at: samplePayload.generated_at,
  agents: [
    ...samplePayload.agents,
    { id: "11111111-1111-4111-8111-111111111109", name: "Hana Mahmoud", photo_url: null, sales_count: 10, last_sale_at: "2026-12-19T12:00:00Z" },
    { id: "11111111-1111-4111-8111-111111111110", name: "محمد أيمن عبدالله", photo_url: null, sales_count: 9, last_sale_at: "2026-12-19T09:40:00Z" },
    { id: "11111111-1111-4111-8111-111111111111", name: "Aisha Khalid", photo_url: null, sales_count: 9, last_sale_at: "2026-12-20T08:15:00Z" },
    { id: "11111111-1111-4111-8111-111111111112", name: "Shahd El-Gamal", photo_url: null, sales_count: 7, last_sale_at: "2026-12-18T14:10:00Z" },
    { id: "11111111-1111-4111-8111-111111111113", name: "عمر شريف حسن", photo_url: null, sales_count: 6, last_sale_at: "2026-12-18T11:30:00Z" },
    { id: "11111111-1111-4111-8111-111111111114", name: "Dina Wael", photo_url: null, sales_count: 6, last_sale_at: "2026-12-19T17:20:00Z" },
    { id: "11111111-1111-4111-8111-111111111115", name: "Tarek Mansour", photo_url: null, sales_count: 4, last_sale_at: "2026-12-16T10:00:00Z" },
    { id: "11111111-1111-4111-8111-111111111116", name: "سارة عبد الرحمن", photo_url: null, sales_count: 3, last_sale_at: "2026-12-15T16:45:00Z" },
    { id: "11111111-1111-4111-8111-111111111117", name: "Ziad Hisham", photo_url: null, sales_count: 2, last_sale_at: "2026-12-14T13:15:00Z" },
    { id: "11111111-1111-4111-8111-111111111118", name: "رنا حسام الدين", photo_url: null, sales_count: 1, last_sale_at: "2026-12-12T11:00:00Z" },
    { id: "11111111-1111-4111-8111-111111111119", name: "Mostafa Nabil", photo_url: null, sales_count: 1, last_sale_at: "2026-12-13T09:20:00Z" },
    { id: "11111111-1111-4111-8111-111111111120", name: "ياسمين فؤاد", photo_url: null, sales_count: 0, last_sale_at: null },
  ],
};

const LONG_NAMES: LeaderboardPayload = {
  period: samplePayload.period,
  generated_at: samplePayload.generated_at,
  agents: [
    {
      id: "11111111-1111-4111-8111-111111111101",
      name: "Abdelrahman Mohamed El-Sayed El-Shazly Al-Masry",
      photo_url: null,
      sales_count: 22,
      last_sale_at: "2026-12-20T16:40:00Z",
    },
    {
      id: "11111111-1111-4111-8111-111111111102",
      name: "عبدالرحمن محمد إبراهيم مصطفى الشاذلي المنصوري",
      photo_url: null,
      sales_count: 18,
      last_sale_at: "2026-12-20T15:10:00Z",
    },
    {
      id: "11111111-1111-4111-8111-111111111103",
      name: "Khadija Mostafa Abdelhamid El-Gharbawy",
      photo_url: null,
      sales_count: 16,
      last_sale_at: "2026-12-20T17:12:00Z",
    },
    {
      id: "11111111-1111-4111-8111-111111111104",
      name: "Mohamed Mahmoud Abdelaziz El-Kholy El-Mansoury Junior",
      photo_url: null,
      sales_count: 12,
      last_sale_at: "2026-12-19T14:25:00Z",
    },
    {
      id: "11111111-1111-4111-8111-111111111105",
      name: "فاطمة الزهراء طارق عبدالحميد السعيد الشريف",
      photo_url: null,
      sales_count: 12,
      last_sale_at: "2026-12-20T11:05:00Z",
    },
    ...samplePayload.agents.slice(5),
  ],
};

const ALL_ZERO: LeaderboardPayload = {
  period: { start: "2026-12-26", end: "2027-01-25" },
  generated_at: "2026-12-26T07:05:00Z",
  agents: samplePayload.agents.map((a) => ({
    ...a,
    sales_count: 0,
    last_sale_at: null,
  })),
};

const FEW_AGENTS: LeaderboardPayload = {
  period: samplePayload.period,
  generated_at: samplePayload.generated_at,
  agents: samplePayload.agents.slice(0, 3),
};

export function getPreviewScenario(rawCase: string | null): FixtureScenario {
  const key = (rawCase ?? "default").toLowerCase() as PreviewCase;
  switch (key) {
    case "few":
      return { payload: FEW_AGENTS, label: "3 agents" };
    case "twenty":
      return { payload: TWENTY_AGENTS, label: "20 agents (auto-paging)" };
    case "long":
      return { payload: LONG_NAMES, label: "Long names (ellipsis)" };
    case "zero":
      return { payload: ALL_ZERO, label: "All at zero (start of month)" };
    case "movement":
      return {
        payload: sampleNextPayload,
        previousPayload: samplePayload,
        label: "Movement arrows preview",
      };
    case "stale":
      return {
        payload: samplePayload,
        stale: true,
        label: "Stale banner preview",
      };
    case "empty":
      return { payload: null, label: "Empty state preview" };
    case "default":
    default:
      return { payload: samplePayload, label: "Default 8-agent fixture" };
  }
}
