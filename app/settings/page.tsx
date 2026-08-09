import type { Metadata } from "next";
import { SectionWorkspace } from "../components/SectionWorkspace";

export const metadata: Metadata = { title: "Einstellungen | NEXUS OS" };
export default function SettingsPage() { return <SectionWorkspace section="settings" />; }
