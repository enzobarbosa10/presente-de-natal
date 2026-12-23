import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PresentView } from "@/components/experience/present-view";
import { LoadingScreen } from "@/components/ui/status-screen";
import { getPublicPresent } from "@/server/presents";

export async function generateMetadata({ params }: PageProps<"/presente/[id]">): Promise<Metadata> {
  const { id } = await params;
  const data = await getPublicPresent(id);
  const title = data ? `Um presente para ${data.present.recipientName}` : "Um presente para você";
  const description = data
    ? `${data.present.creatorName} preparou uma árvore de Natal cheia de lembranças para ${data.present.recipientName}.`
    : "Uma árvore de Natal cheia de lembranças, feita especialmente para você.";
  return {
    title: { absolute: title },
    description,
    openGraph: { title, description, type: "website", locale: "pt_BR" },
    twitter: { card: "summary_large_image", title, description },
    // Presentes são pessoais: não devem aparecer em buscadores.
    robots: { index: false, follow: false },
  };
}

async function PresentLoader({ params }: Pick<PageProps<"/presente/[id]">, "params">) {
  const { id } = await params;
  const data = await getPublicPresent(id);
  if (!data) notFound();
  return <PresentView data={data} />;
}

export default function PresentPage({ params }: PageProps<"/presente/[id]">) {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <PresentLoader params={params} />
    </Suspense>
  );
}
