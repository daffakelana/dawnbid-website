import type { Metadata } from "next";
import { Confirm } from "@/components/app/Confirm";

export const metadata: Metadata = { title: "Confirm and fund" };

export default function ConfirmPage() {
  return <Confirm />;
}
