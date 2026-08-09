import type { Metadata } from "next";
import { ChangelogCenter } from "../components/ChangelogCenter";

export const metadata: Metadata = { title: "Changelog | NEXUS OS" };
export default function Changelog() { return <ChangelogCenter />; }
