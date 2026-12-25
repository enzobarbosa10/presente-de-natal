"use client";

import { Gift, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusScreen } from "@/components/ui/status-screen";

/** Falha ao carregar (banco fora do ar, por exemplo): diferente de "presente não encontrado". */
export default function PresentError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <StatusScreen
      title="Seu presente está demorando a abrir"
      icon={<Gift className="size-10" aria-hidden="true" />}
      actions={
        <Button onClick={() => retry()}>
          <RotateCw className="size-4" aria-hidden="true" /> Tentar de novo
        </Button>
      }
    >
      <p>É uma falha temporária do nosso lado: o presente continua guardado.</p>
      <p>Espere um instante e tente de novo.</p>
    </StatusScreen>
  );
}
