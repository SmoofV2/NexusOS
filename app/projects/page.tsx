import type { Metadata } from "next";
import { SectionWorkspace } from "../components/SectionWorkspace";

export const metadata: Metadata = { title: "Projekte | NEXUS OS" };
export default function Projects() { return <SectionWorkspace section="projects" />; }
