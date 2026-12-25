import type { Metadata } from "next";
import { AccountProvider } from "@/components/auth/account-provider";
import { wordBouquetExperience } from "@/features/word-bouquet/module";

export const metadata: Metadata = {
  title: { absolute: "Buquê de Palavras" },
  description: "Um buquê de flores desenhado por milhares de letras, com as palavras que você escolher.",
};

export default function BouquetEditorPage() {
  const { Editor, defaultConfig } = wordBouquetExperience;
  return (
    <AccountProvider>
      <Editor initialConfig={defaultConfig()} />
    </AccountProvider>
  );
}
