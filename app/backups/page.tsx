import type { Metadata } from "next";
import { BackupCenter } from "../components/BackupCenter";

export const metadata: Metadata = { title: "Backups | NEXUS OS" };

export default function BackupsPage() {
  return <BackupCenter />;
}
