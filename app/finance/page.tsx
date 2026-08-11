import type { Metadata } from "next";
import { FinanceCenter } from "../components/FinanceCenter";

export const metadata: Metadata = {
  title: "Finanzen | NEXUS OS",
  description: "Konten, Kategorien, Budgets und Transaktionen im NEXUS Finance Center.",
};

export default function FinancePage() {
  return <FinanceCenter />;
}
