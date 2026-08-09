import type { Metadata } from "next";
import { CalendarCenter } from "../components/CalendarCenter";

export const metadata: Metadata = {
  title: "Kalender | NEXUS OS",
  description: "Exakte Termine und Zeitplanung im NEXUS Calendar Center.",
};

export default function CalendarPage() {
  return <CalendarCenter />;
}
