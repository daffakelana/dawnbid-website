import type { Metadata } from "next";
import { Suspense } from "react";
import { ProviderView } from "@/components/app/Providers";
import { Loading } from "@/components/app/ui";
import { recordById } from "@/lib/providerRecord";

// Only signed-in visitors see this page: AppShell's Gate draws a sign-in
// screen in its place, so the server never renders it. Skip Next's
// instant-navigation check, which needs the page in the server render.
export const instant = false;

export async function generateMetadata({ params }: PageProps<"/app/providers/[id]">): Promise<Metadata> {
  const { id } = await params;
  return { title: recordById(id)?.name ?? "Provider" };
}

export default function ProviderPage({ params }: PageProps<"/app/providers/[id]">) {
  return (
    <Suspense fallback={<Loading what="provider" />}>
      {params.then(({ id }) => (
        <ProviderView id={id} />
      ))}
    </Suspense>
  );
}
