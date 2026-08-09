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
      page_size: 20,
      result_type: "page",
    }),
  });

  const body = await response.json() as { results?: NotionPage[]; message?: string };
  if (!response.ok) throw new Error(body.message || "Der Notion-Pfand-Log ist gerade nicht erreichbar.");

  const latest = body.results?.find((page) => {
    const balance = page.properties?.["Balance Bottles"]?.number;
    const isTest = page.properties?.["Test Entry"]?.checkbox === true;
    return page.object === "page" && Boolean(page.id && page.created_time)
      && Number.isInteger(balance) && (balance as number) >= 0 && (balance as number) <= 100000 && !isTest;
  });
  const balance = latest?.properties?.["Balance Bottles"]?.number;
  if (!latest?.id || !latest.created_time || !Number.isInteger(balance)) {
    throw new Error("Im Pfand-Log wurde noch kein gültiger Gesamtstand gefunden.");
  }

  return synchronizePfandBalance({
    externalId: latest.id,
    balance: balance as number,
    externalCreatedAt: latest.created_time,
  });
}
