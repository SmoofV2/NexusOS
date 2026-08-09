import type { Metadata } from "next";
import { AutomationCenter } from "../components/AutomationCenter";

export const metadata: Metadata = {
  title: "Automationen | NEXUS OS",
  description: "Regeln, Verbindungen und Ereignisse im NEXUS Automation Center.",
};

export default function AutomationsPage() {
  return <AutomationCenter />;
}
