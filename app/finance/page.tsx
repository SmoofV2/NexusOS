import type { Metadata } from "next";
import { SectionWorkspace } from "../components/SectionWorkspace";

export const metadata: Metadata = { title: "Finanzen | NEXUS OS" };
export default function Finance() { return <SectionWorkspace section="finance" />; }
