from datetime import date, datetime, timezone


def compute_updated_streak(
    last_rep_date: date | None,
    current_streak: int,
    longest_streak: int,
    rep_date: date,
) -> tuple[int, int, date]:
    """Calculate next streak state without double-counting multiple reps on the same day.

    Rules:
    - First rep ever (`last_rep_date is None`): streak becomes 1.
    - Same calendar day (`rep_date == last_rep_date`): keep streak unchanged (no double-count).
    - Next calendar day (`rep_date - last_rep_date == 1 day`): increment streak by 1.
    - Gap of 2+ days (`rep_date - last_rep_date > 1 day`): reset current streak to 1.
    - Older/backdated rep (`rep_date < last_rep_date`): preserve existing state safely.
    """
    if last_rep_date is None:
        new_current = 1
        new_last = rep_date
    elif rep_date == last_rep_date:
        new_current = max(current_streak, 1)
        new_last = last_rep_date
    elif (rep_date - last_rep_date).days == 1:
        new_current = max(current_streak, 0) + 1
        new_last = rep_date
    elif rep_date < last_rep_date:
        return current_streak, longest_streak, last_rep_date
    else:
        new_current = 1
        new_last = rep_date

    new_longest = max(longest_streak, new_current)
    return new_current, new_longest, new_last


def compute_streaks_from_timestamps(
    timestamps: list[str],
    today: date | None = None,
) -> tuple[int, int, date | None]:
    """Recompute (current_streak, longest_streak, last_rep_date) from ISO timestamps.

    Deduplicates calendar dates in UTC so multiple reps on the same day count once.
    If the most recent rep is older than yesterday relative to `today`, current_streak is 0.
    """
    if not timestamps:
        return 0, 0, None

    unique_dates = sorted(
        {
            datetime.fromisoformat(ts.replace("Z", "+00:00"))
            .astimezone(timezone.utc)
            .date()
            for ts in timestamps
        }
    )

    longest = 1
    run = 1
    for i in range(1, len(unique_dates)):
        if (unique_dates[i] - unique_dates[i - 1]).days == 1:
            run += 1
        else:
            run = 1
        longest = max(longest, run)

    ref_today = today or datetime.now(timezone.utc).date()
    last_date = unique_dates[-1]
    gap = (ref_today - last_date).days
    current = run if gap <= 1 else 0
    return current, longest, last_date
