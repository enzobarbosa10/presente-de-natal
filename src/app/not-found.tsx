import { ButtonLink } from "@/components/ui/button";
import { StatusScreen } from "@/components/ui/status-screen";

export default function NotFound() {
  return (
    <StatusScreen title="Esta página não existe" actions={<ButtonLink href="/">Ir para o início</ButtonLink>}>
      <p>O endereço pode ter sido digitado errado ou a página mudou de lugar.</p>
    </StatusScreen>
  );
}
