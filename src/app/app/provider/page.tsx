import type { Metadata } from "next";
import { ProviderOverview } from "@/components/provider/Overview";

// Only signed-in visitors see this page: AppShell's Gate draws a sign-in
// screen in its place, so the server never renders it. Skip Next's
// instant-navigation check, which needs the page in the server render.
export const instant = false;

export const metadata: Metadata = { title: "Provide GPUs" };

export default function Page() {
  return <ProviderOverview />;
}
