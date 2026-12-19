import type { ModuleItem } from "@/lib/types";

interface ModuleCardProps {
  module: ModuleItem;
  userCode: string;
  onUserCodeChange: (value: string) => void;
  validationError: string | null;
  submitError: string | null;
  submitting: boolean;
  onSubmit: () => void;
}

const DIFFICULTY_STYLES: Record<ModuleItem["difficulty"], string> = {
  "Warm-up": "bg-zinc-800 text-emerald-400 border-emerald-500/30",
  "Working Set": "bg-zinc-800 text-sky-300 border-sky-500/30",
  PR: "bg-amber-500/15 text-amber-300 border-amber-400/40",
};

export function ModuleCard({
  module,
  userCode,
  onUserCodeChange,
  validationError,
  submitError,
  submitting,
  onSubmit,
}: ModuleCardProps) {
  return (
    <section className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wider text-zinc-400 mb-1">
            Day {module.day} • ~{module.estimated_minutes} min rep
          </p>
          <h2 className="text-xl font-bold text-white">{module.title}</h2>
        </div>
        <span
          className={`text-xs font-semibold px-3 py-1 rounded-full border ${DIFFICULTY_STYLES[module.difficulty]}`}
        >
          {module.difficulty}
        </span>
      </div>

      {/* 1. Watch: Short concept video */}
      <div className="space-y-2">
        <h3 className="text-xs uppercase tracking-wider text-emerald-400 font-bold">
          1. Watch Concept Brief
        </h3>
        <div className="aspect-video w-full overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
          <iframe
            src={module.video_url}
            title={`${module.title} concept video`}
            className="w-full h-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      </div>

      {/* 2. Read: 5-Bullet Cheat Sheet */}
      <div className="space-y-2">
        <h3 className="text-xs uppercase tracking-wider text-emerald-400 font-bold">
          2. Read Cheat Sheet (2 mins)
        </h3>
        <ul className="space-y-1.5 text-sm text-zinc-300 list-disc list-inside bg-zinc-950/60 border border-zinc-800/80 rounded-xl p-4">
          {module.cheat_sheet.map((point, idx) => (
            <li key={idx}>{point}</li>
          ))}
        </ul>
      </div>

      {/* 3. Implement: Code / Logic Submission */}
      <div className="space-y-3">
        <h3 className="text-xs uppercase tracking-wider text-emerald-400 font-bold">
          3. Implement &amp; Log Your Rep
        </h3>
        <p className="text-sm text-zinc-300 bg-zinc-950 border border-zinc-800 rounded-lg p-3">
          {module.task_prompt}
        </p>
        <textarea
          value={userCode}
          onChange={(e) => onUserCodeChange(e.target.value)}
          rows={8}
          disabled={submitting}
          placeholder="Write your Python or JavaScript code here..."
          className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-4 font-mono text-sm text-emerald-300 placeholder-zinc-600 focus:outline-none focus:border-emerald-500 disabled:opacity-60"
        />

        {validationError && (
          <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/40 text-amber-300 text-xs">
            {validationError}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onSubmit}
            disabled={submitting}
            className="w-full md:w-auto px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-zinc-800 disabled:text-zinc-500 text-zinc-950 font-bold text-sm transition flex items-center justify-center gap-2"
          >
            {submitting && (
              <span
                aria-hidden="true"
                className="h-4 w-4 rounded-full border-2 border-zinc-500 border-t-zinc-200 animate-spin"
              />
            )}
            {submitting
              ? "Coach is reviewing..."
              : "Submit Rep & Get AI Coach Feedback"}
          </button>
        </div>

        {submitError && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-red-500/10 border border-red-500/40 text-red-300 text-sm"
          >
            <strong className="font-semibold">Submission failed: </strong>
            {submitError}
          </div>
        )}
      </div>
    </section>
  );
}
