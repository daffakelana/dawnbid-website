import type { Metadata } from "next";
import "../landing.css";
import "./app.css";
import { AppShell } from "@/components/app/AppShell";

export const metadata: Metadata = {
  title: {
    template: "%s · Dawnbid",
    default: "Dawnbid app",
  },
  description: "Upload a batch, set a budget and a deadline, and let GPU providers bid for it.",
};

export default function AppLayout({ children }: LayoutProps<"/app">) {
  return <AppShell>{children}</AppShell>;
}
