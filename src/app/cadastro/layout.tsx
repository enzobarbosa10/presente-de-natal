import { AccountProvider } from "@/components/auth/account-provider";

export default function SignUpLayout({ children }: LayoutProps<"/cadastro">) {
  return <AccountProvider>{children}</AccountProvider>;
}
