import type { Metadata } from "next";
import { Suspense } from "react";
import { JobView } from "@/components/app/JobView";
import { Loading } from "@/components/app/ui";

// Only signed-in visitors see this page: AppShell's Gate draws a sign-in
// screen in its place, so the server never renders it. Skip Next's
// instant-navigation check, which needs the page in the server render.
export const instant = false;

export const metadata: Metadata = { title: "Job" };

export default function JobPage({ params }: PageProps<"/app/jobs/[id]">) {
  return (
    <Suspense fallback={<Loading what="job" />}>
      {params.then(({ id }) => (
        <JobView id={id} />
      ))}
    </Suspense>
  );
}
