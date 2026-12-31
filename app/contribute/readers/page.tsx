"use client";

import ReaderCommentsInbox from "@/components/contributor/ReaderCommentsInbox";
import { BackLink, Banner, ErrorBox, Loading, PageTitle } from "@/components/contributor/ui";
import { contributorApi } from "@/lib/contributor/client";
import { useContributor, useLoad } from "@/lib/contributor/hooks";
import type { ReaderCommentsData } from "@/lib/health-wiki/readerComments";

export default function ReaderCommentsPage() {
  const { me, error: meError } = useContributor();
  const list = useLoad<ReaderCommentsData>(() => contributorApi.readerComments());

  if (meError) return <ErrorBox message={meError} />;
  if (!me || list.loading) return <Loading />;
  if (list.error || !list.data) return <ErrorBox message={list.error ?? "Could not load readers' comments."} onRetry={list.reload} />;
  const data = list.data;

  return (
    <div>
      <BackLink href="/contribute">My articles</BackLink>
      <PageTitle title="Reader comments" sub="What readers wrote under the articles you wrote or reviewed." />
      <div className="mb-6">
        <Banner tone="info">Comments show to readers as soon as they are posted. You can reply, allow a comment that was held back for its wording, and look at comments readers have reported. Only the NexEagle team can take a comment down; if one should go, write to the team.</Banner>
      </div>
      <ReaderCommentsInbox comments={data.comments} onChange={(next) => list.setData({ ...data, comments: data.comments.map((c) => (c.id === next.id ? next : c)) })} />
    </div>
  );
}
