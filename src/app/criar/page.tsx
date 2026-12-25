import { auth } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import { Suspense } from "react";
import { EditorApp } from "@/components/editor/editor-app";
import { LoadingScreen } from "@/components/ui/status-screen";

export const metadata: Metadata = {
  title: "Criar minha árvore",
  description: "Monte sua árvore de memórias em cinco passos: o casal, as fotos, os presentes, a carta e a revisão.",
  robots: { index: false, follow: false },
};

async function ProtectedEditor({ searchParams }: Pick<PageProps<"/criar">, "searchParams">) {
  // Sem login, leva para /entrar e volta para cá depois.
  await auth.protect();
  const { presente, rascunho, novo } = await searchParams;
  return (
    <EditorApp
      presentId={typeof presente === "string" ? presente : null}
      draftId={typeof rascunho === "string" ? rascunho : null}
      fresh={novo === "1"}
    />
  );
}

/**
 * Sem parâmetros, retoma o rascunho não publicado mais recente. ?rascunho=ID abre
 * um rascunho específico, ?presente=ID edita um presente publicado e ?novo=1
 * começa em branco.
 */
export default function CreatePage({ searchParams }: PageProps<"/criar">) {
  return (
    <Suspense fallback={<LoadingScreen label="Abrindo o editor…" />}>
      <ProtectedEditor searchParams={searchParams} />
    </Suspense>
  );
}
