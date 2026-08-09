import {
  ensureAutomationStorage,
  listAutomationEvents,
  listAutomationRules,
  setAutomationRuleEnabled,
  testAutomationRule,
} from "../../../db/automation-store";
import { readJsonObject } from "../json";

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Automationen sind gerade nicht verfügbar.";
}

export async function GET() {
  try {
    await ensureAutomationStorage();
    const [rules, events] = await Promise.all([
      listAutomationRules(),
      listAutomationEvents(),
    ]);
    return Response.json({ rules, events });
  } catch (error) {
    return Response.json({ error: errorMessage(error) }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await readJsonObject(request);
    if (!body || typeof body.id !== "string" || typeof body.enabled !== "boolean") {
      return Response.json({ error: "Regel und gewünschter Status fehlen." }, { status: 400 });
    }
    await ensureAutomationStorage();
    const rule = await setAutomationRuleEnabled(body.id.slice(0, 120), body.enabled);
    if (!rule) return Response.json({ error: "Automationsregel nicht gefunden." }, { status: 404 });
    return Response.json({ rule, events: await listAutomationEvents() });
  } catch (error) {
    return Response.json({ error: errorMessage(error) }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await readJsonObject(request);
    if (!body || body.operation !== "test" || typeof body.id !== "string") {
      return Response.json({ error: "Nur sichere Testläufe sind hier erlaubt." }, { status: 400 });
    }
    await ensureAutomationStorage();
    const result = await testAutomationRule(body.id.slice(0, 120));
    if (!result) return Response.json({ error: "Automationsregel nicht gefunden." }, { status: 404 });
    return Response.json({ ...result, events: await listAutomationEvents() });
  } catch (error) {
    return Response.json({ error: errorMessage(error) }, { status: 500 });
  }
}
