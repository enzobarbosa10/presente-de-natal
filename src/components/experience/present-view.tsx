"use client";

import { primeImages } from "@/features/memories/services";
import type { PresentWithImages } from "@/features/memories/types";
import { GiftExperience } from "./gift-experience";
import { ShareButton } from "./share-button";

/** Página pública do presente: recebe os dados do servidor e renderiza a experiência final. */
export function PresentView({ data }: { data: PresentWithImages }) {
  const { present, images } = data;
  // As URLs das fotos já vêm do servidor: nenhuma requisição extra para exibi-las.
  primeImages(Object.values(images));
  return (
    <GiftExperience
      content={present}
      toolbar={<ShareButton path={`/presente/${present.id}`} recipientName={present.recipientName} />}
    />
  );
}
