import type { Metadata } from "next";
import { SectionWorkspace } from "../components/SectionWorkspace";

export const metadata: Metadata = { title: "Counter | NEXUS OS" };
export default function Counter() { return <SectionWorkspace section="counter" />; }
