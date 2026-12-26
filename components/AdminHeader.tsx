"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogoutButton } from "./LogoutButton";

const NAV_LINKS = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/questions", label: "Question Bank" },
  { href: "/admin/questions/new", label: "Add Question" },
  { href: "/admin/questions/bulk", label: "Bulk Upload" },
  { href: "/admin/questions/ai", label: "AI Drafts" },
  { href: "/admin/analytics", label: "Analytics" },
];

export function AdminHeader() {
  const pathname = usePathname();

  return (
    <header className="border-b border-zinc-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3">
        <div className="flex flex-wrap items-center gap-6">
          <Link
            href="/admin"
            className="text-base font-semibold tracking-tight text-zinc-900"
          >
            UPSC MCQ Admin
          </Link>
          <nav className="flex flex-wrap items-center gap-1">
            {NAV_LINKS.map((item) => {
              const isActive =
                item.href === "/admin"
                  ? pathname === "/admin"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                    isActive
                      ? "bg-zinc-900 text-white"
                      : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
        <LogoutButton />
      </div>
    </header>
  );
}
