import { Suspense } from "react";
import { AdminHeader } from "@/components/AdminHeader";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900">
      <Suspense fallback={<div className="h-14 border-b border-zinc-200 bg-white" />}>
        <AdminHeader />
      </Suspense>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}
