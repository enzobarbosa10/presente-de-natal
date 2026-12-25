import { auth } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { DraftPreview } from "@/components/experience/draft-preview";
import { LoadingScreen } from "@/components/ui/status-screen";

export const metadata: Metadata = {
  title: "Prévia do presente",
  robots: { index: false, follow: false },
};

async function ProtectedPreview({ searchParams }: Pick<PageProps<"/criar/previa">, "searchParams">) {
  await auth.protect();
  const { rascunho } = await searchParams;
  const draftId = typeof rascunho === "string" ? rascunho : null;
  return <DraftPreview key={draftId} draftId={draftId} />;
}

/** ?rascunho=ID mostra aquele rascunho; sem ele, o não publicado mais recente. */
export default function PreviewPage({ searchParams }: PageProps<"/criar/previa">) {
  return (
    <Suspense fallback={<LoadingScreen label="Montando a prévia…" />}>
      <ProtectedPreview searchParams={searchParams} />
    </Suspense>
  );
}
