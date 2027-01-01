"use client";

import HindiVersionEditor from "@/components/contributor/HindiVersionEditor";
import { BackLink, ErrorBox, Loading, PageTitle } from "@/components/contributor/ui";
import { contributorApi } from "@/lib/contributor/client";
import { useContributor, useLoad } from "@/lib/contributor/hooks";
import type { HindiVersion } from "@/lib/contributor/types";

export default function HindiVersionPage({ params }: { params: { slug: string } }) {
  const { me, error: meError } = useContributor();
  const version = useLoad<HindiVersion>(() => contributorApi.hindi(params.slug), [params.slug]);

  if (meError) return <ErrorBox message={meError} />;
  if (!me || version.loading) return <Loading />;
  if (version.error || !version.data) return <ErrorBox message={version.error ?? "Could not load the Hindi version."} onRetry={version.reload} />;

  return (
    <div>
      <BackLink href="/contribute?tab=published">My articles</BackLink>
      <PageTitle title="Hindi version" sub={version.data.english.title} />
      <HindiVersionEditor initial={version.data} />
    </div>
  );
}
