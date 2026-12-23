import type { Metadata } from "next";
import { Suspense } from "react";
import { BouquetLoading, BouquetNotFound } from "@/features/word-bouquet/components/shared-word-bouquet";
import { WordBouquetViewer } from "@/features/word-bouquet/components/word-bouquet-viewer";
import { getPublicExperience } from "@/server/experiences";

export const metadata: Metadata = {
  title: { absolute: "Um buquê de palavras para você" },
  description: "Um buquê de flores feito de palavras, construído especialmente para você.",
  robots: { index: false, follow: false },
};

async function BouquetLoader({ params }: Pick<PageProps<"/buque/[id]">, "params">) {
  const { id } = await params;
  const record = await getPublicExperience("word-bouquet", id);
  if (!record) return <BouquetNotFound />;
  return <WordBouquetViewer config={record.config} />;
}

/** `params` é dado de requisição: o carregamento fica dentro de <Suspense>. */
export default function SharedBouquetPage({ params }: PageProps<"/buque/[id]">) {
  return (
    <Suspense fallback={<BouquetLoading />}>
      <BouquetLoader params={params} />
    </Suspense>
  );
}
