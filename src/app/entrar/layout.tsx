import { AccountProvider } from "@/components/auth/account-provider";

export default function SignInLayout({ children }: LayoutProps<"/entrar">) {
  return <AccountProvider>{children}</AccountProvider>;
}
