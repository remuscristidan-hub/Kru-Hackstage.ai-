import { AccountFlow } from "@/components/fan/account-flow";

// ?signin=1: fanul are deja cont (alt telefon, sesiune pierdută, email deja folosit).
// ?next=: ecranul de fan de pe care l-a trimis aici AccountGate, ca să revină pe el după cont
export default async function Page({ searchParams }: PageProps<"/account">) {
  const { signin, next } = await searchParams;
  return <AccountFlow startWithSignIn={signin !== undefined} next={typeof next === "string" ? next : null} />;
}
