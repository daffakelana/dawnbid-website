import type { Metadata } from "next";
import { WalletPage } from "@/components/app/WalletPage";

export const metadata: Metadata = { title: "Wallet" };

export default function Page() {
  return <WalletPage />;
}
