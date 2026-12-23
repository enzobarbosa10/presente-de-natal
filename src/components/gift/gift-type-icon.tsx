import { Compass, HeartHandshake, StickyNote, Ticket, type LucideProps } from "lucide-react";
import type { GiftType } from "@/features/memories/types";

const ICONS = {
  vale: Ticket,
  bilhete: StickyNote,
  promessa: HeartHandshake,
  pista: Compass,
} as const;

export function GiftTypeIcon({ type, ...props }: { type: GiftType } & LucideProps) {
  const Icon = ICONS[type];
  return <Icon aria-hidden="true" {...props} />;
}
