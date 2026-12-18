import type { Metadata } from "next";
import { Compare } from "@/components/app/Compare";

export const metadata: Metadata = { title: "Compare windows" };

export default function ComparePage() {
  return <Compare />;
}
