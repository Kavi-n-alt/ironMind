import Link from "next/link";
import type { TargetRole } from "@/lib/types";

interface HeaderStatsProps {
  role: TargetRole;
  day: number | null;
  repsLogged: number | null;
  confidence: number | null;
  currentStreak: number | null;
  loading: boolean;
  userEmail?: string | null;
  onSignOut?: () => void;
}

export function HeaderStats({
  role,
  day,
  repsLogged,
  confidence,
  currentStreak,
  loading,
  userEmail,
  onSignOut,
}: HeaderStatsProps) {
  const confidencePct = confidence ?? 0;

  return (
    <header className="space-y-4 border-b border-zinc-800 pb-5">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-white">
            IRON<span className="text-emerald-400">MIND</span>
          </h1>
          <p className="text-zinc-400 text-sm">
            {role}
            {day !== null ? ` • Day ${day}` : ""} • No empty hype. Just daily reps.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-center min-w-[92px]">
            <div className="text-xl font-bold text-emerald-400">
              {loading || repsLogged === null ? "—" : repsLogged}
            </div>
            <div className="text-[11px] uppercase tracking-wider text-zinc-400">
              Reps
            </div>
          </div>

          <div className="bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-center min-w-[92px]">
            <div className="text-xl font-bold text-amber-300">
              {loading || currentStreak === null ? "—" : `${currentStreak}d`}
            </div>
            <div className="text-[11px] uppercase tracking-wider text-zinc-400">
              Streak
            </div>
          </div>

          <div className="bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 w-40">
            <div className="flex justify-between text-xs mb-1">
              <span className="text-zinc-400">Confidence</span>
              <span className="text-emerald-400 font-semibold">
                {loading || confidence === null ? "—" : `${confidencePct}%`}
              </span>
            </div>
            <div className="w-full bg-zinc-800 rounded-full h-2 overflow-hidden">
              <div
                className="bg-emerald-400 h-2 rounded-full transition-all duration-500"
                style={{
                  width: `${loading || confidence === null ? 0 : confidencePct}%`,
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {userEmail && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
          <span>
            Signed in as <strong className="text-zinc-200">{userEmail}</strong>
          </span>
          <div className="flex items-center gap-3">
            <Link
              href="/profile"
              className="px-3 py-1 rounded-lg bg-zinc-900 border border-zinc-700 text-emerald-300 hover:border-emerald-400 transition font-semibold"
            >
              Proof-of-Work Profile
            </Link>
            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                className="px-3 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300 hover:border-zinc-600 transition"
              >
                Sign Out
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
