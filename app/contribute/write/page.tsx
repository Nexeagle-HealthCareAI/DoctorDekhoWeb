"use client";

import ArticleForm from "@/components/contributor/ArticleForm";
import { BackLink, Loading, PageTitle } from "@/components/contributor/ui";
import { useContributor } from "@/lib/contributor/hooks";
import { canSelfPublish } from "@/lib/contributor/types";

export default function WritePage() {
  const { me } = useContributor();
  if (!me) return <Loading />;
  return (
    <div>
      <BackLink href="/contribute">My articles</BackLink>
      <PageTitle title="Write an article" sub={canSelfPublish(me) ? "Write in plain language for patients and readers. As a verified doctor you publish it yourself." : "Write in plain language for patients and readers. It is checked before it goes live."} />
      <ArticleForm me={me} />
    </div>
  );
}
