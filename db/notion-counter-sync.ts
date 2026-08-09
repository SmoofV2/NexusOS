import { env } from "cloudflare:workers";
import { synchronizePfandBalance } from "./counter-store";

const PFAND_DATA_SOURCE_ID = "17ca9f3c-c722-4895-afdb-1147409d691a";
const NOTION_VERSION = "2026-03-11";

type NotionPage = {
  object?: string;
  id?: string;
  created_time?: string;
  properties?: Record<string, {
    number?: number | null;
    checkbox?: boolean;
    select?: { name?: string } | null;
  }>;
};

type PfandLogEvent = {
  id: string;
  createdAt: string;
  balance: number;
  bottles: number;
  action: "Added" | "Returned" | "Correction" | "Reset";
  source: string;
};

function notionToken() {
  const runtimeEnv = env as unknown as { NEXUS_NOTION_TOKEN?: string };
  const token = runtimeEnv.NEXUS_NOTION_TOKEN?.trim();
  if (!token) throw new Error("Die Notion-Verbindung ist noch nicht eingerichtet.");
  return token;
}

export async function synchronizePfandFromNotion() {
  const response = await fetch(`https://api.notion.com/v1/data_sources/${PFAND_DATA_SOURCE_ID}/query`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${notionToken()}`,
      "Content-Type": "application/json",
      "Notion-Version": NOTION_VERSION,
    },
    body: JSON.stringify({
      sorts: [{ timestamp: "created_time", direction: "descending" }],
      page_size: 100,
      result_type: "page",
    }),
  });

  const body = await response.json() as { results?: NotionPage[]; message?: string };
  if (!response.ok) throw new Error(body.message || "Der Notion-Pfand-Log ist gerade nicht erreichbar.");

  const events = (body.results ?? []).flatMap((page): PfandLogEvent[] => {
    const balance = page.properties?.["Balance Bottles"]?.number;
    const bottles = page.properties?.Bottles?.number;
    const action = page.properties?.Action?.select?.name;
    const source = page.properties?.Source?.select?.name;
    const isTest = page.properties?.["Test Entry"]?.checkbox === true;
    if (page.object !== "page" || !page.id || !page.created_time || isTest
      || !Number.isInteger(balance) || (balance as number) < 0 || (balance as number) > 100000
      || !["Added", "Returned", "Correction", "Reset"].includes(action ?? "")) return [];
    return [{
      id: page.id,
      createdAt: page.created_time,
      balance: balance as number,
      bottles: Number.isInteger(bottles) && (bottles as number) > 0 ? bottles as number : 1,
      action: action as PfandLogEvent["action"],
      source: source || "Notion Pfand Log",
    }];
  }).sort((left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt));

  if (!events.length) {
    throw new Error("Im Pfand-Log wurde noch kein gültiger Gesamtstand gefunden.");
  }

  let result: Awaited<ReturnType<typeof synchronizePfandBalance>> | null = null;
  for (const event of events) {
    result = await synchronizePfandBalance({
      externalId: event.id,
      balance: event.balance,
      externalCreatedAt: event.createdAt,
      action: event.action,
      bottles: event.bottles,
      externalSource: event.source,
    });
  }
  if (!result) throw new Error("Der Data-Jar-Abgleich konnte nicht abgeschlossen werden.");
  return result;
}
