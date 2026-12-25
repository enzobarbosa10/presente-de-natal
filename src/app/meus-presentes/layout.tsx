import { AccountProvider } from "@/components/auth/account-provider";

export default function MyPresentsLayout({ children }: LayoutProps<"/meus-presentes">) {
  return <AccountProvider>{children}</AccountProvider>;
}
