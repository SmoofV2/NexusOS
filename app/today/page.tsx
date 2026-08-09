import type { Metadata } from "next";
import { TodayCenter } from "../components/TodayCenter";

export const metadata: Metadata = { title: "Heute & Woche | NEXUS OS" };
export default function Today() { return <TodayCenter />; }
