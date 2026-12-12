import { AccountGate } from "@/components/fan/account-gate";
import { DropScreen } from "@/components/fan/drop-screen";

export default function Page() {
  return (
    <AccountGate hold>
      <DropScreen />
    </AccountGate>
  );
}
