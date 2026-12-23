interface SectionHeadingProps {
  id: string;
  eyebrow: string;
  title: string;
  description?: string;
}

export function SectionHeading({ id, eyebrow, title, description }: SectionHeadingProps) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <p className="text-xs font-semibold tracking-[0.3em] text-gold-400 uppercase">{eyebrow}</p>
      <h2 id={id} className="mt-3 font-serif text-4xl leading-tight font-semibold text-balance text-cream sm:text-5xl">
        {title}
      </h2>
      {description ? <p className="mt-4 text-base leading-relaxed text-sage">{description}</p> : null}
    </div>
  );
}
