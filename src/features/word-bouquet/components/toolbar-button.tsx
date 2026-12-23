"use client";

import type { ReactNode } from "react";

interface ToolbarButtonProps {
  /** Nome acessível completo (leitor de tela e dica ao passar o mouse). */
  label: string;
  /** Rótulo curto exibido ao lado do ícone em telas largas. */
  short: string;
  onClick: () => void;
  children: ReactNode;
  disabled?: boolean;
  pressed?: boolean;
  expanded?: boolean;
  tone?: "default" | "alert" | "highlight";
}

const TONES = {
  default: "text-white/65 hover:text-white",
  alert: "text-[#ff6b84] hover:text-[#ff8da0]",
  highlight: "text-[#9fd2ff] hover:text-white",
} as const;

export function ToolbarButton({
  label,
  short,
  onClick,
  children,
  disabled,
  pressed,
  expanded,
  tone = "default",
}: ToolbarButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={pressed}
      aria-expanded={expanded}
      title={label}
      className={`flex h-10 shrink-0 items-center gap-2 rounded-full px-3 text-[11px] lowercase tracking-[0.12em] transition-colors hover:bg-white/[0.07] focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/60 disabled:pointer-events-none disabled:opacity-30 [&_svg]:size-4 [&_svg]:stroke-[1.5] ${TONES[tone]}`}
    >
      {children}
      <span className="hidden md:inline" aria-hidden>
        {short}
      </span>
    </button>
  );
}
