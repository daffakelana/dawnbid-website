import type { Metadata } from "next";
import { Suspense } from "react";
import { JobView } from "@/components/app/JobView";
import { Loading } from "@/components/app/ui";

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
