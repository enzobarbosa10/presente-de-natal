import { Gift } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { StatusScreen } from "@/components/ui/status-screen";

export default function PresentNotFound() {
  return (
    <StatusScreen
      title="Não encontramos este presente"
      icon={<Gift className="size-10" aria-hidden="true" />}
      actions={
        <>
          <ButtonLink href="/criar">Criar uma árvore</ButtonLink>
          <ButtonLink href="/" variant="secondary">
            Conhecer o presente
          </ButtonLink>
        </>
      }
    >
      <p>Confira se o link foi copiado inteiro. Se ele estiver certo, o presente pode ter sido removido por quem o criou.</p>
    </StatusScreen>
  );
}
