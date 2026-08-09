import type { Metadata } from "next";
import { DataImportCenter } from "../components/DataImportCenter";

export const metadata: Metadata = {
  title: "Datenimport | NEXUS OS",
  description: "Geschütztes Import-Center für NEXUS-Backups und strukturierte Datenstände.",
};

export default function ImportPage() {
  return <DataImportCenter />;
}
