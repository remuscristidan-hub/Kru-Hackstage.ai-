import { TabBar } from "@/components/fan/tab-bar";

export default function TabsLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <main className="flex flex-1 flex-col gap-4 px-6 pt-14 pb-28">{children}</main>
      <TabBar />
    </>
  );
}
