"use client";

import Link from "next/link";
import { LogoutButton } from "./LogoutButton";

export function UserHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/quiz" className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white shadow-xs">
            UP
          </span>
          <span className="text-base font-bold tracking-tight text-slate-900">
            UPSC MCQ{" "}
            <span className="font-medium text-indigo-600">Practice</span>
          </span>
        </Link>
        <LogoutButton />
      </div>
    </header>
  );
}
