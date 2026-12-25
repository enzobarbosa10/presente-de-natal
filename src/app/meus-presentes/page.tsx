import { auth } from "@clerk/nextjs/server";
import { ExternalLink, FileText, Flower2, Gift, PencilLine, Plus } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountHeader } from "@/components/account/account-header";
import { PresentActions } from "@/components/account/present-actions";
import { ButtonLink } from "@/components/ui/button";
import { listOwnerDrafts } from "@/server/drafts";
import { listOwnerExperiences } from "@/server/experiences";
import { listOwnerPresents } from "@/server/presents";

export const metadata: Metadata = {
  title: "Meus presentes",
  robots: { index: false, follow: false },
};

const dateFormat = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "long",
  year: "numeric",
  // O servidor roda em UTC: sem o fuso, o que é salvo à noite apareceria com a data do dia seguinte.
  timeZone: "America/Sao_Paulo",
});

function formatDate(iso: string): string {
  return iso ? dateFormat.format(new Date(iso)) : "";
}

function photoLabel(count: number): string {
  return `${count} ${count === 1 ? "foto" : "fotos"}`;
}

function ListSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true">
      {[0, 1].map((key) => (
        <div key={key} className="h-28 animate-pulse rounded-2xl bg-cream/5" />
      ))}
    </div>
  );
}

async function PresentList() {
  const { userId } = await auth.protect();
  const [drafts, presents, bouquets] = await Promise.all([
    listOwnerDrafts(userId),
    listOwnerPresents(userId),
    listOwnerExperiences(userId),
  ]);

  if (drafts.length === 0 && presents.length === 0 && bouquets.length === 0) {
    return (
      <div className="rounded-2xl border border-sage/15 bg-night/50 p-8 text-center">
        <Gift className="mx-auto size-10 text-gold-400" aria-hidden="true" />
        <p className="mt-4 text-sage">Você ainda não começou nenhum presente.</p>
        <ButtonLink href="/criar" className="mt-6">
          <Plus className="size-4" aria-hidden="true" /> Criar minha árvore
        </ButtonLink>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      {drafts.length > 0 ? (
        <section aria-labelledby="rascunhos" className="space-y-3">
          <h2 id="rascunhos" className="font-serif text-2xl font-semibold">
            Rascunhos
          </h2>
          <ul className="space-y-3">
            {drafts.map((draft) => {
              const name = draft.recipientName.trim();
              return (
                <li
                  key={draft.id}
                  className="flex flex-col gap-4 rounded-2xl border border-sage/15 bg-night/50 p-4 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-4">
                    <FileText className="size-8 shrink-0 text-gold-400" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-cream">{name ? `Para ${name}` : "Árvore sem nome"}</p>
                      <p className="text-xs text-sage">
                        {photoLabel(draft.photoCount)} · salvo em {formatDate(draft.updatedAt)}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <ButtonLink href={`/criar?rascunho=${draft.id}`} variant="secondary" size="sm">
                      <PencilLine className="size-4" aria-hidden="true" /> Continuar
                    </ButtonLink>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {presents.length > 0 ? (
        <section aria-labelledby="arvores" className="space-y-3">
          <h2 id="arvores" className="font-serif text-2xl font-semibold">
            Árvores de memórias
          </h2>
          <ul className="space-y-3">
            {presents.map((present) => (
              <li
                key={present.id}
                className="flex flex-col gap-4 rounded-2xl border border-sage/15 bg-night/50 p-4"
              >
                <div className="flex min-w-0 flex-1 items-center gap-4">
                  <div className="size-16 shrink-0 overflow-hidden rounded-full border border-gold-500/40 bg-pine-900">
                    {present.coverThumbUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element -- miniatura já comprimida no envio
                      <img src={present.coverThumbUrl} alt="" className="size-full object-cover" />
                    ) : null}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-cream">Para {present.recipientName}</p>
                    <p className="text-xs text-sage">
                      {photoLabel(present.photoCount)} · atualizado em {formatDate(present.updatedAt)}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <ButtonLink href={`/presente/${present.id}`} variant="secondary" size="sm">
                    <ExternalLink className="size-4" aria-hidden="true" /> Abrir
                  </ButtonLink>
                  <ButtonLink href={`/criar?presente=${present.id}`} variant="secondary" size="sm">
                    <PencilLine className="size-4" aria-hidden="true" /> Editar
                  </ButtonLink>
                  <PresentActions kind="tree" id={present.id} recipientName={present.recipientName} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {bouquets.length > 0 ? (
        <section aria-labelledby="buques" className="space-y-3">
          <h2 id="buques" className="font-serif text-2xl font-semibold">
            Buquês de palavras
          </h2>
          <ul className="space-y-3">
            {bouquets.map((bouquet) => (
              <li
                key={bouquet.id}
                className="flex flex-col gap-4 rounded-2xl border border-sage/15 bg-night/50 p-4"
              >
                <div className="flex flex-1 items-center gap-4">
                  <Flower2 className="size-8 shrink-0 text-gold-400" aria-hidden="true" />
                  <p className="text-sm text-sage">Criado em {formatDate(bouquet.createdAt)}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <ButtonLink href={`/buque/${bouquet.id}`} variant="secondary" size="sm">
                    <ExternalLink className="size-4" aria-hidden="true" /> Abrir
                  </ButtonLink>
                  <PresentActions kind="bouquet" id={bouquet.id} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

export default function MyPresentsPage() {
  return (
    <div className="night-sky min-h-dvh">
      <AccountHeader />
      <main className="mx-auto max-w-3xl px-4 pt-8 pb-24 sm:px-6">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <h1 className="font-serif text-4xl font-semibold">Meus presentes</h1>
          <div className="flex flex-wrap gap-2">
            <ButtonLink href="/buque" variant="secondary" size="sm">
              <Flower2 className="size-4" aria-hidden="true" /> Novo buquê
            </ButtonLink>
            <ButtonLink href="/criar?novo=1" size="sm">
              <Plus className="size-4" aria-hidden="true" /> Nova árvore
            </ButtonLink>
          </div>
        </div>
        <Suspense fallback={<ListSkeleton />}>
          <PresentList />
        </Suspense>
      </main>
    </div>
  );
}
