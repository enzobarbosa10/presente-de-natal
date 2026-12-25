"use client";

import { Download } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

interface PresentQrCodeProps {
  url: string;
  /** Nome usado no arquivo baixado (ex.: "presente-ana"). */
  fileName: string;
  /** Descrição da imagem e legenda (padrão: textos do presente). */
  label?: string;
  caption?: string;
  className?: string;
}

function slug(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "presente";
}

/**
 * QR Code do link do presente, para imprimir num cartão ou colocar junto do
 * presente físico. A biblioteca só é carregada quando o QR aparece na tela.
 */
export function PresentQrCode({
  url,
  fileName,
  label = "QR Code com o link do presente",
  caption = "Aponte a câmera do celular para abrir o presente.",
  className = "",
}: PresentQrCodeProps) {
  const [svg, setSvg] = useState<{ url: string; markup: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    void import("qrcode").then(async (QRCode) => {
      const markup = await QRCode.toString(url, {
        type: "svg",
        margin: 1,
        errorCorrectionLevel: "M",
        color: { dark: "#091714", light: "#fbf6ec" },
      });
      if (!cancelled) setSvg({ url, markup });
    });
    return () => {
      cancelled = true;
    };
  }, [url]);

  async function download() {
    const QRCode = await import("qrcode");
    const dataUrl = await QRCode.toDataURL(url, {
      width: 1024,
      margin: 2,
      errorCorrectionLevel: "M",
      color: { dark: "#091714", light: "#ffffff" },
    });
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = `${slug(fileName)}-qrcode.png`;
    link.click();
  }

  return (
    <figure className={`flex flex-col items-center gap-3 ${className}`}>
      <div
        role="img"
        aria-label={label}
        className="size-40 overflow-hidden rounded-xl bg-paper p-1.5 [&>svg]:size-full"
        // SVG gerado localmente pela biblioteca qrcode a partir da URL.
        dangerouslySetInnerHTML={svg?.url === url ? { __html: svg.markup } : undefined}
      />
      <figcaption className="text-xs text-sage">{caption}</figcaption>
      <Button variant="ghost" size="sm" onClick={() => void download()}>
        <Download className="size-4" aria-hidden="true" /> Baixar QR Code
      </Button>
    </figure>
  );
}
