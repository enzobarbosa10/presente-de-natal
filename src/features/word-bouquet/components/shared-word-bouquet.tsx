import Link from "next/link";

export function BouquetLoading() {
  return (
    <div className="fixed inset-0 grid place-items-center bg-black text-[11px] tracking-[0.3em] text-white/40">
      colhendo as palavras…
    </div>
  );
}

export function BouquetNotFound() {
  return (
    <main className="fixed inset-0 flex flex-col items-center justify-center gap-5 bg-black px-6 text-center text-white">
      <p className="text-[11px] uppercase tracking-[0.3em] text-white/40">buquê não encontrado</p>
      <p className="max-w-sm text-[13px] leading-relaxed text-white/60">
        Este link não corresponde a nenhum buquê. Confira se ele foi copiado inteiro ou monte um novo.
      </p>
      <Link
        href="/buque"
        className="rounded-full border border-white/15 px-5 py-2.5 text-[12px] tracking-[0.08em] text-white/80 transition-colors hover:border-white/40 hover:text-white"
      >
        Montar um buquê
      </Link>
    </main>
  );
}
