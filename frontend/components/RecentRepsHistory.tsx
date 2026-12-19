import type { RepHistoryItem } from "@/lib/types";

interface RecentRepsHistoryProps {
  reps: RepHistoryItem[];
  loading: boolean;
  error: string | null;
}

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function RecentRepsHistory({
  reps,
  loading,
  error,
}: RecentRepsHistoryProps) {
  return (
    <section className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm uppercase tracking-wider text-zinc-300 font-bold">
          Recent Reps History
        </h3>
        <span className="text-xs text-zinc-500">Synced with Supabase</span>
      </div>

      {loading ? (
        <p className="text-sm text-zinc-400">Loading saved reps...</p>
      ) : error ? (
        <div
          role="alert"
          className="p-3 rounded-xl bg-red-500/10 border border-red-500/40 text-red-300 text-sm"
        >
          {error}
        </div>
      ) : reps.length === 0 ? (
        <p className="text-sm text-zinc-400">
          No reps logged yet. Submit your first rep above to start building proof-of-work.
        </p>
      ) : (
        <ul className="space-y-3">
          {reps.map((rep) => (
            <li
              key={rep.id}
              className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-full font-semibold border ${
                      rep.verdict === "PASS"
                        ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                        : rep.verdict === "RETRY"
                          ? "bg-amber-500/15 text-amber-300 border-amber-500/40"
                          : "bg-zinc-800 text-zinc-300 border-zinc-700"
                    }`}
                  >
                    {rep.verdict}
                  </span>
                  <span className="text-zinc-300 font-medium">
                    {rep.module_id ?? rep.role}
                  </span>
                  <span className="text-zinc-500">• {rep.energy_mode}</span>
                </div>
                <div className="text-zinc-500">
                  Confidence: <span className="text-emerald-400">{rep.confidence_after}%</span>{" "}
                  • {formatTimestamp(rep.created_at)}
                </div>
              </div>
              <p className="text-xs text-zinc-400 whitespace-pre-line line-clamp-3">
                {rep.feedback}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
