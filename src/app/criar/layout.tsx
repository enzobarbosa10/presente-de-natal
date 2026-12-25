import { AccountProvider } from "@/components/auth/account-provider";

export default function CreateLayout({ children }: LayoutProps<"/criar">) {
  return <AccountProvider>{children}</AccountProvider>;
}
