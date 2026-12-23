import { SignUp } from "@clerk/nextjs";
import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";

export const metadata: Metadata = { title: "Criar conta", robots: { index: false, follow: false } };

export default function SignUpPage() {
  return (
    <AuthShell>
      {/* O formulário lê a URL (etapas do login): fica fora da casca estática. */}
      <Suspense>
        <SignUp />
      </Suspense>
    </AuthShell>
  );
}
