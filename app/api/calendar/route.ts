import {
  createCalendarEvent,
  deleteCalendarEvent,
  ensureCalendarStorage,
  listCalendarEvents,
  updateCalendarEvent,
  type CalendarEventInput,
} from "../../../db/calendar-store";
import { ensureContentStorage } from "../../../db/content-store";
import { readJsonObject } from "../json";

const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const eventTypes = new Set(["Termin", "Fokus", "Review", "Erinnerung"]);
const statuses = new Set(["Geplant", "Bestätigt", "Erledigt"]);

function validDate(value: string) {
  if (!datePattern.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function parseInput(body: Record<string, unknown> | null): CalendarEventInput | null {
  if (!body) return null;
  const title = typeof body.title === "string" ? body.title.trim().slice(0, 160) : "";
  const startDate = typeof body.startDate === "string" ? body.startDate : "";
  const endDate = typeof body.endDate === "string" ? body.endDate : "";
  const allDay = body.allDay === true;
  const startTime = allDay ? null : typeof body.startTime === "string" && timePattern.test(body.startTime) ? body.startTime : null;
  const endTime = allDay ? null : typeof body.endTime === "string" && timePattern.test(body.endTime) ? body.endTime : null;
  const eventType = typeof body.eventType === "string" && eventTypes.has(body.eventType) ? body.eventType : "Termin";
  const projectId = typeof body.projectId === "string" && body.projectId ? body.projectId.slice(0, 120) : null;
  const location = typeof body.location === "string" ? body.location.trim().slice(0, 240) : "";
  const notes = typeof body.notes === "string" ? body.notes.trim().slice(0, 3000) : "";
  const status = typeof body.status === "string" && statuses.has(body.status) ? body.status : "Geplant";
  if (!title || !validDate(startDate) || !validDate(endDate) || endDate < startDate) return null;
  if (!allDay && (!startTime || !endTime || (endDate === startDate && endTime <= startTime))) return null;
  return { title, startDate, endDate, startTime, endTime, allDay, eventType, projectId, location, notes, status };
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Kalender ist gerade nicht verfügbar.";
}

export async function GET(request: Request) {
  try {
    await ensureContentStorage();
    await ensureCalendarStorage();
    const url = new URL(request.url);
    const requestedStart = url.searchParams.get("start");
    const requestedEnd = url.searchParams.get("end");
    const start = requestedStart && validDate(requestedStart) ? requestedStart : undefined;
    const end = requestedEnd && validDate(requestedEnd) ? requestedEnd : undefined;
    return Response.json({ events: await listCalendarEvents(start, end) });
  } catch (error) {
    return Response.json({ error: errorMessage(error) }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const input = parseInput(await readJsonObject(request));
    if (!input) return Response.json({ error: "Bitte prüfe Titel, Datum und Uhrzeit." }, { status: 400 });
    await ensureContentStorage();
    const event = await createCalendarEvent(input);
    return Response.json({ event }, { status: 201 });
  } catch (error) {
    return Response.json({ error: errorMessage(error) }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await readJsonObject(request);
    const id = body && typeof body.id === "string" ? body.id.slice(0, 120) : "";
    const input = parseInput(body);
    if (!id || !input) return Response.json({ error: "Termin und gültige Daten werden benötigt." }, { status: 400 });
    await ensureContentStorage();
    const event = await updateCalendarEvent(id, input);
    if (!event) return Response.json({ error: "Termin nicht gefunden." }, { status: 404 });
    return Response.json({ event });
  } catch (error) {
    return Response.json({ error: errorMessage(error) }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const id = new URL(request.url).searchParams.get("id");
    if (!id) return Response.json({ error: "Termin-ID fehlt." }, { status: 400 });
    const event = await deleteCalendarEvent(id.slice(0, 120));
    if (!event) return Response.json({ error: "Termin nicht gefunden." }, { status: 404 });
    return Response.json({ event });
  } catch (error) {
    return Response.json({ error: errorMessage(error) }, { status: 500 });
  }
}
