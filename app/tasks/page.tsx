import type { Metadata } from "next";
import { SectionWorkspace } from "../components/SectionWorkspace";

export const metadata: Metadata = { title: "Aufgaben | NEXUS OS" };
export default function Tasks() { return <SectionWorkspace section="tasks" />; }
