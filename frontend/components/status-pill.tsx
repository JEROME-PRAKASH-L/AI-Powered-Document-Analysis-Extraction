interface StatusPillProps {
  status: string;
}

const statusStyles: Record<string, string> = {
  completed: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  processing: "bg-amber-50 text-amber-700 ring-amber-200",
  failed: "bg-rose-50 text-rose-700 ring-rose-200",
};

export function StatusPill({ status }: StatusPillProps) {
  const normalized = status.toLowerCase();
  const tone = statusStyles[normalized] ?? "bg-slate-100 text-slate-700 ring-slate-200";

  return (
    <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold capitalize ring-1 ${tone}`}>
      {normalized}
    </span>
  );
}

