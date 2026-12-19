-- IronMind Phase 1: Dev Seed Script (3 daily Software Engineer modules)
-- Run after 001_init_schema.sql in Supabase SQL Editor. Safe to re-run (UPSERT).

insert into public.modules (
    id,
    role,
    day,
    difficulty,
    title,
    estimated_minutes,
    video_url,
    cheat_sheet,
    task_prompt,
    is_active
)
values
(
    'swe-day-01',
    'Software Engineer',
    1,
    'Warm-up',
    'Reverse a String Without Built-ins',
    5,
    'https://www.youtube.com/embed/dQw4w9WgXcQ',
    '[
        "Strings are immutable in Python/JS — build a new result or use a char array.",
        "Use two pointers (left = 0, right = n - 1) and swap until they meet.",
        "Time complexity: O(n) — you visit each character at most once.",
        "Space complexity: O(n) when building a new string; O(1) in-place on mutable char arrays.",
        "Watch edge cases: empty string '''' and single character ''a''."
    ]'::jsonb,
    'Write a function `reverseString(s)` in Python or JavaScript that reverses a string without using `.reverse()` or slicing `[::-1]`.',
    true
),
(
    'swe-day-02',
    'Software Engineer',
    2,
    'Working Set',
    'Two Sum with a Hash Map',
    15,
    'https://www.youtube.com/embed/KLlXCFG5TnA',
    '[
        "Brute force checks every pair in O(n^2) — too slow for large inputs.",
        "Trade space for speed: store seen values as `{value: index}` in a hash map.",
        "For each number `x`, compute `complement = target - x` before inserting `x`.",
        "If `complement` is already in the map, return `[map[complement], i]` immediately.",
        "Edge cases: duplicate values like `[3, 3]` with target `6`, and negative numbers."
    ]'::jsonb,
    'Write a function `twoSum(nums, target)` in Python or JavaScript that returns the indices of the two numbers that add up to `target` in O(n) time without using the same element twice.',
    true
),
(
    'swe-day-03',
    'Software Engineer',
    3,
    'PR',
    'Valid Parentheses Using a Stack',
    25,
    'https://www.youtube.com/embed/WTzjTskDFMg',
    '[
        "Nested brackets follow Last-In, First-Out (LIFO) order — a stack fits naturally.",
        "Map each closing bracket to its expected opening bracket for clean lookups.",
        "Push opening brackets onto the stack; on a closing bracket, check non-empty and top match.",
        "Time complexity: O(n); worst-case space complexity: O(n) when all chars are openers.",
        "At the end, the string is valid only if the stack is completely empty (catches `\"(()\"`)."
    ]'::jsonb,
    'Write a function `isValid(s)` in Python or JavaScript that returns `True`/`true` if a string containing `()[]{}` has every bracket properly opened and closed in the correct order.',
    true
)
on conflict (id) do update set
    role = excluded.role,
    day = excluded.day,
    difficulty = excluded.difficulty,
    title = excluded.title,
    estimated_minutes = excluded.estimated_minutes,
    video_url = excluded.video_url,
    cheat_sheet = excluded.cheat_sheet,
    task_prompt = excluded.task_prompt,
    is_active = excluded.is_active;
