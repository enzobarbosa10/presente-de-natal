import { auth } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { DraftPreview } from "@/components/experience/draft-preview";
import { LoadingScreen } from "@/components/ui/status-screen";

export const metadata: Metadata = {
  title: "Prévia do presente",
  robots: { index: false, follow: false },
};

async function ProtectedPreview() {
  await auth.protect();
  return <DraftPreview />;
}

export default function PreviewPage() {
  return (
    <Suspense fallback={<LoadingScreen label="Montando a prévia…" />}>
      <ProtectedPreview />
    </Suspense>
  );
}
