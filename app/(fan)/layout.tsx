export default function FanLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-140 flex-col bg-snow text-ink">
      {children}
    </div>
  );
}
