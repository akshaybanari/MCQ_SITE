import Link from "next/link";
import { Badge } from "@/components/ui/Badge";

const CARDS = [
  {
    href: "/admin/questions",
    title: "Question Bank",
    badge: "Manage",
    badgeVariant: "indigo" as const,
    description:
      "Browse, search, filter, edit, and delete UPSC GS1 and CSAT questions.",
    iconBg: "bg-indigo-50 text-indigo-600",
    icon: (
      <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
    ),
  },
  {
    href: "/admin/questions/new",
    title: "Add Question",
    badge: "Manual",
    badgeVariant: "emerald" as const,
    description:
      "Create a single MCQ with 4 options, correct answer, and mandatory explanations.",
    iconBg: "bg-emerald-50 text-emerald-600",
    icon: (
      <>
        <circle cx="12" cy="12" r="10" />
        <path d="M8 12h8" />
        <path d="M12 8v8" />
      </>
    ),
  },
  {
    href: "/admin/questions/bulk",
    title: "Bulk Upload",
    badge: "CSV / JSON",
    badgeVariant: "amber" as const,
    description:
      "Import multiple questions at once from a CSV or JSON file with row validation.",
    iconBg: "bg-amber-50 text-amber-600",
    icon: (
      <>
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
        <polyline points="17 8 12 3 7 8" />
        <line x1="12" x2="12" y1="3" y2="15" />
      </>
    ),
  },
  {
    href: "/admin/questions/ai",
    title: "AI Draft Generator",
    badge: "Gemini AI",
    badgeVariant: "indigo" as const,
    description:
      "Generate UPSC-style MCQ drafts using Google Gemini, review/edit, and publish.",
    iconBg: "bg-indigo-50 text-indigo-600",
    icon: (
      <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
    ),
  },
  {
    href: "/admin/analytics",
    title: "Analytics",
    badge: "Insights",
    badgeVariant: "neutral" as const,
    description:
      "Track user accuracy, subject/topic performance, trends, and attempt reviews.",
    iconBg: "bg-slate-100 text-slate-700",
    icon: (
      <>
        <path d="M3 3v18h18" />
        <path d="m19 9-5 5-4-4-3 3" />
      </>
    ),
  },
];

export default function AdminPage() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Admin Dashboard
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage the UPSC MCQ question bank, AI drafting, bulk imports, and
          performance analytics.
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {CARDS.map((card) => (
          <Link
            key={card.href}
            href={card.href}
            className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md"
          >
            <div>
              <div className="flex items-center justify-between gap-3">
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-lg ${card.iconBg}`}
                >
                  <svg
                    className="h-5 w-5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    {card.icon}
                  </svg>
                </span>
                <Badge variant={card.badgeVariant}>{card.badge}</Badge>
              </div>
              <h2 className="mt-4 text-lg font-semibold text-slate-900 group-hover:text-indigo-700">
                {card.title}
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                {card.description}
              </p>
            </div>
            <span className="mt-4 text-xs font-semibold text-indigo-600 group-hover:translate-x-0.5 transition">
              Open →
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
