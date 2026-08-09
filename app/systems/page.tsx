import type { Metadata } from "next";
import { SectionWorkspace } from "../components/SectionWorkspace";

export const metadata: Metadata = { title: "Systeme | NEXUS OS" };
export default function Systems() { return <SectionWorkspace section="systems" />; }
