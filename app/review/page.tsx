import type { Metadata } from "next";
import { SectionWorkspace } from "../components/SectionWorkspace";

export const metadata: Metadata = { title: "Review | NEXUS OS" };
export default function Review() { return <SectionWorkspace section="review" />; }
