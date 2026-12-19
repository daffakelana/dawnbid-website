import type { Metadata } from "next";
import { Market } from "@/components/app/Market";

export const metadata: Metadata = { title: { absolute: "Market · Dawnbid" } };

export default function MarketPage() {
  return <Market />;
}
