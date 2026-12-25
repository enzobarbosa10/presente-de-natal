"use client";

import { KnownImagesContext } from "@/features/memories/hooks/use-image-urls";
import type { PresentWithImages } from "@/features/memories/types";
import { GiftExperience } from "./gift-experience";
import { ShareButton } from "./share-button";

/** Página pública do presente: recebe os dados do servidor e renderiza a experiência final. */
export function PresentView({ data }: { data: PresentWithImages }) {
  const { present, images } = data;
  return (
    // As URLs das fotos já vêm do servidor: nenhuma requisição extra para exibi-las.
    <KnownImagesContext value={images}>
      <GiftExperience
        content={present}
        toolbar={<ShareButton path={`/presente/${present.id}`} recipientName={present.recipientName} />}
      />
    </KnownImagesContext>
  );
}
