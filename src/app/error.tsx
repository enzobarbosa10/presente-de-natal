"use client";

import { RotateCw, TriangleAlert } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { StatusScreen } from "@/components/ui/status-screen";

/** Falha inesperada em qualquer página. A mensagem do erro é interna e não é mostrada. */
export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <StatusScreen
      title="Algo não saiu como esperado"
      icon={<TriangleAlert className="size-10" aria-hidden="true" />}
      actions={
        <>
          <Button onClick={() => retry()}>
            <RotateCw className="size-4" aria-hidden="true" /> Tentar de novo
          </Button>
          <ButtonLink href="/" variant="secondary">
            Ir para o início
          </ButtonLink>
        </>
      }
    >
      <p>Tivemos um problema ao abrir esta página. Espere um instante e tente de novo.</p>
    </StatusScreen>
  );
}
