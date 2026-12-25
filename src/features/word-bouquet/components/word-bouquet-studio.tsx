"use client";

import { useAuth, useClerk } from "@clerk/nextjs";
import { Copy, Link as LinkIcon, Share2, Type, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { getGiftExperience } from "@/features/experiences/registry";
import { saveGiftExperience, type GiftExperienceRecord } from "@/features/experiences/service";
import type { GiftExperienceEditorProps } from "@/features/experiences/types";
import { storageErrorMessage } from "@/lib/storage/errors";
import { copyText, shareLink } from "@/lib/share/share";
import { DEFAULT_WORDS, REGION_INFO, REGION_ORDER, WORD_LIMITS } from "../constants";
import { validateWords, wordsKey } from "../schemas/validation";
import type { BouquetWordErrors, BouquetWords, WordBouquetConfig } from "../types";
import { ToolbarButton } from "./toolbar-button";
import { WordBouquetView } from "./word-bouquet-view";

type SavedBouquet = GiftExperienceRecord<"word-bouquet", WordBouquetConfig>;

const EMPTY_DRAFT: BouquetWords = { rose: "", light: "", paper: "", leaf: "", butterfly: "" };

/** Preenche o formulário só com as palavras que diferem do padrão (os campos são opcionais). */
function draftFrom(words: BouquetWords): BouquetWords {
  const draft = { ...EMPTY_DRAFT };
  for (const region of REGION_ORDER) if (words[region] !== DEFAULT_WORDS[region]) draft[region] = words[region];
  return draft;
}

/** Editor do Buquê de Palavras: a prévia é o próprio `WordBouquetView` da página final. */
export function WordBouquetStudio({ initialConfig }: GiftExperienceEditorProps<WordBouquetConfig>) {
  const formId = useId();
  const [words, setWords] = useState<BouquetWords>(initialConfig.words);
  const [draft, setDraft] = useState<BouquetWords>(() => draftFrom(initialConfig.words));
  const [errors, setErrors] = useState<BouquetWordErrors>({});
  const [open, setOpen] = useState(false);
  const [replaySignal, setReplaySignal] = useState(0);
  const [saved, setSaved] = useState<SavedBouquet | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const { isSignedIn } = useAuth();
  const clerk = useClerk();
  const firstFieldRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;
    firstFieldRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  /** Valida o formulário; em caso de erro, leva o foco ao primeiro campo inválido. */
  const validate = (): BouquetWords | null => {
    const result = validateWords(draft);
    setErrors(result.errors);
    const firstInvalid = REGION_ORDER.find((region) => result.errors[region]);
    if (firstInvalid) {
      panelRef.current?.querySelector<HTMLInputElement>(`#${CSS.escape(`${formId}-${firstInvalid}`)}`)?.focus();
      return null;
    }
    return result.words;
  };

  const build = (event: FormEvent) => {
    event.preventDefault();
    const next = validate();
    if (!next) return;
    setWords(next);
    // Mesmo sem mudança de palavras, "Montar meu buquê" reinicia a formação.
    setReplaySignal((n) => n + 1);
    setOpen(false);
  };

  const createLink = async () => {
    const next = validate();
    if (!next) return;
    if (wordsKey(next) !== wordsKey(words)) {
      setWords(next);
      setReplaySignal((n) => n + 1);
    }
    const reuse = saved && wordsKey(saved.config.words) === wordsKey(next) ? saved : null;
    if (!reuse && !isSignedIn) {
      // O link fica guardado na conta de quem cria. O modal mantém as palavras na tela.
      setMessage("Entre na sua conta para criar o link.");
      clerk.openSignIn();
      return;
    }
    if (creating) return;
    setCreating(true);
    try {
      const record =
        reuse ?? (await saveGiftExperience("word-bouquet", { schemaVersion: 1, words: next } satisfies WordBouquetConfig));
      setSaved(record);
      const path = getGiftExperience("word-bouquet").viewPath!(record.id);
      const url = new URL(path, window.location.origin).toString();
      setLink(url);
      const outcome = await shareLink({
        url,
        title: "Buquê de Palavras",
        text: "Fiz um buquê de palavras para você.",
      });
      setMessage(
        outcome === "copied"
          ? "Link copiado."
          : outcome === "manual"
            ? "Copie o link abaixo."
            : outcome === "shared"
              ? "Link compartilhado."
              : null,
      );
    } catch (error) {
      setMessage(storageErrorMessage(error));
    } finally {
      setCreating(false);
    }
  };

  const copyLink = async () => {
    if (!link) return;
    setMessage((await copyText(link)) ? "Link copiado." : "Selecione o link e copie manualmente.");
  };

  return (
    <>
      <WordBouquetView
        words={words}
        replaySignal={replaySignal}
        caption="buquê de palavras"
        toolbarStart={
          <ToolbarButton label="Personalizar palavras" short="palavras" onClick={() => setOpen((v) => !v)} expanded={open}>
            <Type aria-hidden />
          </ToolbarButton>
        }
      />

      {open ? (
        <aside
          ref={panelRef}
          aria-label="Personalizar palavras do buquê"
          className="fixed inset-x-0 bottom-0 z-10 max-h-[82dvh] overflow-y-auto rounded-t-3xl border-t border-white/10 bg-black/85 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5 text-white backdrop-blur-xl md:inset-x-auto md:bottom-6 md:right-6 md:top-6 md:max-h-none md:w-[360px] md:rounded-3xl md:border"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-[11px] uppercase tracking-[0.3em] text-white/80">suas palavras</h2>
              <p className="mt-2 text-[12px] leading-relaxed text-white/50">
                Cada parte do buquê é escrita com uma palavra. Campos em branco mantêm a original.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Fechar"
              className="grid size-9 shrink-0 place-items-center rounded-full text-white/60 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/60"
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>

          <form className="mt-5 space-y-4" onSubmit={build} noValidate>
            {REGION_ORDER.map((region, index) => {
              const info = REGION_INFO[region];
              const id = `${formId}-${region}`;
              const error = errors[region];
              return (
                <div key={region}>
                  <label htmlFor={id} className="flex items-center gap-2 text-[11px] tracking-[0.08em] text-white/60">
                    <span className="size-2 rounded-full" style={{ background: info.swatch }} aria-hidden />
                    {info.label}
                  </label>
                  <input
                    ref={index === 0 ? firstFieldRef : undefined}
                    id={id}
                    name={region}
                    value={draft[region]}
                    onChange={(event) => {
                      const value = event.target.value;
                      setDraft((d) => ({ ...d, [region]: value }));
                      if (errors[region]) setErrors((e) => ({ ...e, [region]: undefined }));
                    }}
                    placeholder={info.hint}
                    maxLength={WORD_LIMITS.max * 2}
                    autoComplete="off"
                    spellCheck={false}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? `${id}-error` : undefined}
                    className="mt-1.5 h-10 w-full rounded-none border-b border-white/15 bg-transparent text-[14px] text-white outline-none focus-visible:outline-none transition-colors placeholder:text-white/25 focus:border-white/60 aria-[invalid]:border-[#ff6b84]"
                  />
                  {error ? (
                    <p id={`${id}-error`} className="mt-1 text-[11px] text-[#ff8da0]">
                      {error}
                    </p>
                  ) : null}
                </div>
              );
            })}

            <div className="flex flex-col gap-2 pt-2">
              <button
                type="submit"
                className="h-11 rounded-full bg-white text-[12px] font-semibold tracking-[0.08em] text-black transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Montar meu buquê
              </button>
              <button
                type="button"
                onClick={() => void createLink()}
                className="flex h-11 items-center justify-center gap-2 rounded-full border border-white/15 text-[12px] tracking-[0.08em] text-white/80 transition-colors hover:border-white/40 hover:text-white focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/60"
              >
                <LinkIcon className="size-3.5" aria-hidden />
                Criar link do presente
              </button>
            </div>
          </form>

          {link ? (
            <div className="mt-5 border-t border-white/10 pt-4">
              <label htmlFor={`${formId}-link`} className="text-[11px] tracking-[0.08em] text-white/60">
                Link do presente
              </label>
              <div className="mt-1.5 flex items-center gap-1">
                <input
                  id={`${formId}-link`}
                  readOnly
                  value={link}
                  onFocus={(event) => event.target.select()}
                  className="h-10 min-w-0 flex-1 rounded-none border-b border-white/15 bg-transparent text-[12px] text-white/80 outline-none focus-visible:outline-none"
                />
                <button
                  type="button"
                  onClick={() => void copyLink()}
                  aria-label="Copiar link"
                  className="grid size-9 place-items-center rounded-full text-white/60 hover:bg-white/10 hover:text-white"
                >
                  <Copy className="size-4" aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={() => void createLink()}
                  aria-label="Compartilhar link"
                  className="grid size-9 place-items-center rounded-full text-white/60 hover:bg-white/10 hover:text-white"
                >
                  <Share2 className="size-4" aria-hidden />
                </button>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-white/40">
                O buquê fica salvo na sua conta, em Meus presentes. O link abre em qualquer aparelho, e quem recebe não
                precisa de conta.
              </p>
            </div>
          ) : null}

          <p className="mt-3 min-h-4 text-[11px] text-white/60" role="status" aria-live="polite">
            {message}
          </p>
        </aside>
      ) : null}
    </>
  );
}
