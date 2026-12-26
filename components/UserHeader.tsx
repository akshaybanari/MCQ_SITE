"use client";

import Link from "next/link";
import { LogoutButton } from "./LogoutButton";

export function UserHeader() {
  return (
    <header className="border-b border-zinc-200 bg-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
        <Link
          href="/quiz"
          className="text-base font-semibold tracking-tight text-zinc-900"
        >
          UPSC MCQ Practice
        </Link>
        <LogoutButton />
      </div>
    </header>
  );
}
