import {
  ensureReviewStorage,
  getOrCreateWeeklyReview,
  listWeeklyReviews,
  updateWeeklyReview,
} from "../../../db/review-store";
import { readJsonObject } from "../json";

const periodPattern = /^\d{4}-W(?:0[1-9]|[1-4]\d|5[0-3])$/;
const stepIds = new Set(["capture", "tasks", "projects", "values", "plan"]);

function currentWeekKey() {
  const now = new Date();
  const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const weekday = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - weekday);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const week = Math.ceil((((date.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Review nicht verfügbar";
}

export async function GET(request: Request) {
  try {
    const requestedPeriod = new URL(request.url).searchParams.get("period");
    const periodKey = requestedPeriod && periodPattern.test(requestedPeriod) ? requestedPeriod : currentWeekKey();
    await ensureReviewStorage();
    const review = await getOrCreateWeeklyReview(periodKey);
    const history = (await listWeeklyReviews(7)).filter((item) => item.id !== review.id).slice(0, 6);
    return Response.json({ review, history });
  } catch (error) {
    return Response.json({ error: errorMessage(error) }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await readJsonObject(request);
    if (!body || typeof body.id !== "string" || !body.id) {
      return Response.json({ error: "Review-ID fehlt." }, { status: 400 });
    }
    const status = body.status === "Abgeschlossen" ? "Abgeschlossen" : body.status === "In Arbeit" ? "In Arbeit" : null;
    const completedSteps = Array.isArray(body.completedSteps)
      ? [...new Set(body.completedSteps.filter((item): item is string => typeof item === "string" && stepIds.has(item)))]
      : null;
    const bottleneck = typeof body.bottleneck === "string" ? body.bottleneck.trim().slice(0, 500) : null;
    const goals = Array.isArray(body.goals) && body.goals.length === 3 && body.goals.every((goal) => typeof goal === "string")
      ? body.goals.map((goal) => goal.trim().slice(0, 240)) as [string, string, string]
      : null;
    const nextAction = typeof body.nextAction === "string" ? body.nextAction.trim().slice(0, 240) : null;
    const notes = typeof body.notes === "string" ? body.notes.trim().slice(0, 3000) : null;

    if (!status || !completedSteps || bottleneck === null || !goals || nextAction === null || notes === null) {
      return Response.json({ error: "Die Review-Daten sind unvollständig." }, { status: 400 });
    }
    if (status === "Abgeschlossen" && (
      completedSteps.length !== stepIds.size || !bottleneck || goals.some((goal) => !goal) || !nextAction
    )) {
      return Response.json({ error: "Zum Abschließen müssen alle Schritte und Entscheidungen ausgefüllt sein." }, { status: 400 });
    }

    await ensureReviewStorage();
    const review = await updateWeeklyReview(body.id, { status, completedSteps, bottleneck, goals, nextAction, notes });
    if (!review) return Response.json({ error: "Review nicht gefunden." }, { status: 404 });
    return Response.json({ review });
  } catch (error) {
    return Response.json({ error: errorMessage(error) }, { status: 500 });
  }
}
