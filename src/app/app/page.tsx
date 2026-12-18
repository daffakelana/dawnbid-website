import type { Metadata } from "next";
import { Market } from "@/components/app/Market";

export const metadata: Metadata = { title: "Market" };

export default function MarketPage() {
  return <Market />;
}
