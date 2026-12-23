import Link from "next/link";
import type { ComponentProps } from "react";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "md" | "lg" | "sm";

const base =
  "inline-flex items-center justify-center gap-2 rounded-full font-semibold tracking-wide transition duration-200 select-none disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-gold-400";

const variants: Record<Variant, string> = {
  primary:
    "bg-gradient-to-b from-gold-400 to-gold-500 text-pine-900 shadow-[0_10px_30px_-12px_rgba(214,180,106,0.7)] hover:from-gold-300 hover:to-gold-400 active:translate-y-px",
  secondary:
    "border border-gold-500/45 bg-pine-900/40 text-cream hover:border-gold-400 hover:bg-pine-800/60 active:translate-y-px",
  ghost: "text-sage hover:bg-cream/5 hover:text-cream",
  danger: "border border-berry-400/50 text-berry-400 hover:bg-berry-500/15 hover:text-cream",
};

const sizes: Record<Size, string> = {
  sm: "min-h-10 px-4 text-sm",
  md: "min-h-12 px-6 text-[0.95rem]",
  lg: "min-h-14 px-8 text-base",
};

export function buttonClasses(variant: Variant = "primary", size: Size = "md", extra = ""): string {
  return `${base} ${variants[variant]} ${sizes[size]} ${extra}`.trim();
}

type ButtonProps = ComponentProps<"button"> & { variant?: Variant; size?: Size };

export function Button({ variant = "primary", size = "md", className = "", type = "button", ...props }: ButtonProps) {
  return <button type={type} className={buttonClasses(variant, size, className)} {...props} />;
}

type ButtonLinkProps = ComponentProps<typeof Link> & { variant?: Variant; size?: Size };

export function ButtonLink({ variant = "primary", size = "md", className = "", ...props }: ButtonLinkProps) {
  return <Link className={buttonClasses(variant, size, className)} {...props} />;
}
