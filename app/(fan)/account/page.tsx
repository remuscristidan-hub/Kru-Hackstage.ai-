import { AccountFlow } from "@/components/fan/account-flow";

// ?signin=1: fanul are deja cont (alt telefon, sesiune pierdută, email deja folosit)
export default async function Page({ searchParams }: PageProps<"/account">) {
  const { signin } = await searchParams;
  return <AccountFlow startWithSignIn={signin !== undefined} />;
}
