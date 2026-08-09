import type { Metadata } from "next";
import { ProjectWorkspace } from "../../components/ProjectWorkspace";

export const metadata: Metadata = { title: "Projekt | NEXUS OS" };

export default async function ProjectDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ProjectWorkspace projectId={id} />;
}
