import type { RepReviewResponse } from "@/lib/types";

interface CoachFeedbackPanelProps {
  review: RepReviewResponse;
}

export function CoachFeedbackPanel({ review }: CoachFeedbackPanelProps) {
  const verdictBadge =
    review.verdict === "PASS"
      ? "bg-emerald-500/20 text-emerald-300 border-emerald-400/50"
      : review.verdict === "RETRY"
        ? "bg-amber-500/20 text-amber-300 border-amber-400/50"
        : "bg-zinc-800 text-zinc-300 border-zinc-700";

  return (
    <section className="p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-xs uppercase tracking-wider text-emerald-400 font-bold">
          IronMind Coach Feedback
        </h4>
        <div className="flex items-center gap-2 text-xs">
          <span className={`px-2.5 py-0.5 rounded-full border font-semibold ${verdictBadge}`}>
            {review.verdict}
          </span>
          <span className="text-zinc-400">
            {review.energy_mode} • Confidence →{" "}
            <strong className="text-emerald-300">{review.confidence_after}%</strong>
          </span>
        </div>
      </div>
      <p className="text-sm text-zinc-200 whitespace-pre-line leading-relaxed">
        {review.feedback}
      </p>
    </section>
  );
}
