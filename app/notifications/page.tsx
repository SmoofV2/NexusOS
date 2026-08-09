import type { Metadata } from "next";
import { NotificationCenter } from "../components/NotificationCenter";

export const metadata: Metadata = { title: "Mitteilungen | NEXUS OS" };
export default function Notifications() { return <NotificationCenter />; }
