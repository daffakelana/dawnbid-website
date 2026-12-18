import type { Metadata } from "next";
import { NewBatch } from "@/components/app/NewBatch";

export const metadata: Metadata = { title: "New batch" };

export default function NewBatchPage() {
  return <NewBatch />;
}
