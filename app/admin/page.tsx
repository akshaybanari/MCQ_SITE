import Link from "next/link";

const CARDS = [
  {
    href: "/admin/questions",
    title: "Question Bank",
    description:
      "Browse, search, filter, edit, and delete UPSC GS1 and CSAT questions.",
  },
  {
    href: "/admin/questions/new",
    title: "Add Question",
    description:
      "Create a single MCQ with 4 options, correct answer, and mandatory explanations.",
  },
  {
    href: "/admin/questions/bulk",
    title: "Bulk Upload",
    description:
      "Import multiple questions at once from a CSV or JSON file with row validation.",
  },
  {
    href: "/admin/questions/ai",
    title: "AI Draft Generator",
    description:
      "Generate UPSC-style MCQ drafts using Google Gemini, review/edit, and publish.",
  },
  {
    href: "/admin/analytics",
    title: "Analytics",
    description:
      "Performance and attempt analytics across subjects and difficulty levels (coming soon).",
  },
];

export default function AdminPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-zinc-900">Admin Dashboard</h1>
        <p className="mt-1 text-sm text-zinc-600">
          Manage the UPSC MCQ question bank and bulk imports.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {CARDS.map((card) => (
          <Link
            key={card.href}
            href={card.href}
            className="block rounded-xl border border-zinc-200 bg-white p-6 shadow-sm transition hover:border-zinc-400"
          >
            <h2 className="text-lg font-semibold text-zinc-900">{card.title}</h2>
            <p className="mt-2 text-sm text-zinc-600">{card.description}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
