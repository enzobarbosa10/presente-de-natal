interface LetterPaperProps {
  recipientName: string;
  message: string;
  signature: string;
  /** Texto exibido quando a carta ainda está vazia (prévia do editor). */
  emptyHint?: string;
  className?: string;
}

/** A carta em papel. Usada na prévia do editor e na experiência final. */
export function LetterPaper({ recipientName, message, signature, emptyHint, className = "" }: LetterPaperProps) {
  const hasMessage = message.trim().length > 0;
  return (
    <article className={`paper-texture rounded-2xl px-6 py-8 text-ink shadow-[0_24px_60px_-28px_rgba(0,0,0,0.9)] sm:px-9 ${className}`}>
      <p className="text-xs font-semibold tracking-[0.22em] text-berry-500 uppercase">
        Para {recipientName.trim() || "você"}
      </p>
      <div className="mt-2 h-px w-16 bg-gold-500/60" aria-hidden="true" />
      <p
        className={`mt-5 font-serif text-[1.3rem] leading-[1.6] break-words whitespace-pre-line ${
          hasMessage ? "text-ink" : "text-ink/70 italic"
        }`}
      >
        {hasMessage ? message.trim() : emptyHint}
      </p>
      {signature.trim() ? (
        <p className="mt-6 text-right font-serif text-2xl font-semibold text-berry-600 italic break-words">
          {signature.trim()}
        </p>
      ) : null}
    </article>
  );
}
