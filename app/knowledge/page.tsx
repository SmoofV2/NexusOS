import type { Metadata } from "next";
import { SectionWorkspace } from "../components/SectionWorkspace";

export const metadata: Metadata = { title: "Wissen | NEXUS OS" };
export default function Knowledge() { return <SectionWorkspace section="knowledge" />; }
