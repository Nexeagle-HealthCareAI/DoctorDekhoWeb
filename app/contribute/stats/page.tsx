"use client";

import { useState } from "react";
import WriterStatsView from "@/components/contributor/WriterStatsView";
import { BackLink, ErrorBox, Loading, PageTitle } from "@/components/contributor/ui";
import { contributorApi } from "@/lib/contributor/client";
import { useContributor, useLoad } from "@/lib/contributor/hooks";
import type { WriterStats } from "@/lib/contributor/types";

export default function ReadershipPage() {
  const { me, error: meError } = useContributor();
  const [days, setDays] = useState(30);
  const stats = useLoad<WriterStats>(() => contributorApi.stats(days), [days]);

  if (meError) return <ErrorBox message={meError} />;
  // The last figures stay on screen while another period loads.
  if (!me || (stats.loading && !stats.data)) return <Loading />;
  if (stats.error || !stats.data) return <ErrorBox message={stats.error ?? "Could not load your readership."} onRetry={stats.reload} />;

  return (
    <div>
      <BackLink href="/contribute">My articles</BackLink>
      <PageTitle title="Readership" sub="How your live articles are being read." />
      <WriterStatsView stats={stats.data} onDays={setDays} busy={stats.loading} />
    </div>
  );
}
