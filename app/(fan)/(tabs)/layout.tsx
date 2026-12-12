import { AccountGate } from "@/components/fan/account-gate";
import { TabBar } from "@/components/fan/tab-bar";

export default function TabsLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <main className="flex flex-1 flex-col gap-4 px-6 pt-14 pb-tab-clear">
        <AccountGate>{children}</AccountGate>
      </main>
      <TabBar />
    </>
  );
}
