"use client";

import ProfileForm from "@/components/contributor/ProfileForm";
import SignInEmailCard from "@/components/contributor/SignInEmailCard";
import { BackLink, ErrorBox, Loading, PageTitle } from "@/components/contributor/ui";
import { contributorApi } from "@/lib/contributor/client";
import { useContributor, useLoad } from "@/lib/contributor/hooks";
import type { ArticleListResponse } from "@/lib/contributor/types";

export default function PublicProfilePage() {
  const { me, error } = useContributor();
  const lists = useLoad<ArticleListResponse>(() => contributorApi.articles());
  if (error) return <ErrorBox message={error} />;
  if (!me || lists.loading) return <Loading />;
  // The public page exists once an article the person wrote, or reviewed, is live.
  const hasPublicPage = (lists.data?.published ?? []).some((a) => !a.awaitingVerification);
  return (
    <div>
      <BackLink href="/contribute">My articles</BackLink>
      <PageTitle title="My public page" sub="What readers see about you beside your articles: your photo, a few lines about you, and where else to find you." />
      <ProfileForm me={me} hasPublicPage={hasPublicPage} />
      <SignInEmailCard me={me} />
    </div>
  );
}
