"use client";

import { QrCode } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { PresentQrCode } from "@/components/experience/present-qr-code";
import { ShareButton } from "@/components/experience/share-button";

interface PresentActionsProps {
  path: string;
  recipientName: string;
}

/** Compartilhar e QR Code de um presente na lista "Meus presentes". */
export function PresentActions({ path, recipientName }: PresentActionsProps) {
  const [qrUrl, setQrUrl] = useState<string | null>(null);

  return (
    <>
      <ShareButton path={path} recipientName={recipientName} />
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setQrUrl(new URL(path, window.location.origin).toString())}
      >
        <QrCode className="size-4" aria-hidden="true" /> QR Code
      </Button>
      <Modal open={qrUrl !== null} onClose={() => setQrUrl(null)} title={`QR Code do presente de ${recipientName}`} size="sm">
        <div className="px-6 pt-2 pb-6">
          {qrUrl ? <PresentQrCode url={qrUrl} fileName={`presente-${recipientName}`} /> : null}
        </div>
      </Modal>
    </>
  );
}
