import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";

async function RootRedirect() {
  const user = await getCurrentUser();

  if (!user) {
    return redirect("/login");
  }

  if (user.role === "ADMIN") {
    return redirect("/admin");
  }

  return redirect("/quiz");
}

export default function HomePage() {
  return (
    <Suspense fallback={null}>
      <RootRedirect />
    </Suspense>
  );
}
