import { clerkMiddleware } from "@clerk/nextjs/server";

/**
 * O Clerk precisa passar por todas as requisições para `auth()` funcionar.
 * O login é exigido em cada página e rota da API que acessa dados protegidos
 * (ver `auth.protect()` nas páginas e `requireUserId()` na API).
 */
export default clerkMiddleware({ signInUrl: "/entrar", signUpUrl: "/cadastro" });

export const config = {
  matcher: [
    // Ignora arquivos internos do Next e estáticos.
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
