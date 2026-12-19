import sys
from datetime import date
from pathlib import Path
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import main  # noqa: E402
from streak import compute_streaks_from_timestamps, compute_updated_streak  # noqa: E402


# ---------------------------------------------------------------------------
# Fake Supabase table builder (unit tests ONLY — never used in runtime code)
# ---------------------------------------------------------------------------
class _FakeQuery:
    def __init__(self, rows: list[dict], store: list[dict] | None = None, table: str = ""):
        self._rows = list(rows)
        self._store = store
        self._table = table
        self._op = "select"
        self._payload: dict | None = None

    def select(self, *_args, **_kwargs):
        self._op = "select"
        return self

    def eq(self, key: str, value):
        self._rows = [r for r in self._rows if r.get(key) == value]
        return self

    def order(self, key: str, desc: bool = False):
        self._rows.sort(key=lambda r: r.get(key, ""), reverse=desc)
        return self

    def limit(self, n: int):
        self._rows = self._rows[:n]
        return self

    def insert(self, payload: dict):
        self._op = "insert"
        self._payload = dict(payload)
        return self

    def update(self, payload: dict):
        self._op = "update"
        self._payload = dict(payload)
        return self

    def execute(self):
        if self._op == "insert" and self._payload is not None and self._store is not None:
            row = {
                "id": f"row-{len(self._store) + 1}",
                "created_at": "2026-12-18T10:00:00+00:00",
                **self._payload,
            }
            self._store.append(row)
            return SimpleNamespace(data=[row], count=1)
        if self._op == "update" and self._payload is not None and self._rows:
            self._rows[0].update(self._payload)
            return SimpleNamespace(data=[self._rows[0]], count=1)
        return SimpleNamespace(data=self._rows, count=len(self._rows))


class _FakeDB:
    def __init__(self, tables: dict[str, list[dict]]):
        self.tables = tables

    def table(self, name: str):
        rows = self.tables.setdefault(name, [])
        return _FakeQuery(rows=rows, store=rows, table=name)


# ---------------------------------------------------------------------------
# Streak unit tests
# ---------------------------------------------------------------------------
def test_streak_first_rep_starts_at_one():
    cur, longest, last_d = compute_updated_streak(None, 0, 0, date(2026, 12, 18))
    assert (cur, longest, last_d) == (1, 1, date(2026, 12, 18))


def test_streak_same_day_reps_do_not_double_count():
    cur, longest, last_d = compute_updated_streak(
        date(2026, 12, 18), 3, 5, date(2026, 12, 18)
    )
    assert (cur, longest, last_d) == (3, 5, date(2026, 12, 18))


def test_streak_consecutive_day_increments():
    cur, longest, last_d = compute_updated_streak(
        date(2026, 12, 18), 2, 2, date(2026, 12, 19)
    )
    assert (cur, longest, last_d) == (3, 3, date(2026, 12, 19))


def test_streak_gap_resets_current_but_keeps_longest():
    cur, longest, last_d = compute_updated_streak(
        date(2026, 12, 15), 4, 7, date(2026, 12, 18)
    )
    assert (cur, longest, last_d) == (1, 7, date(2026, 12, 18))


def test_streaks_from_timestamps_deduplicates_same_day():
    timestamps = [
        "2026-12-16T08:00:00Z",
        "2026-12-16T21:30:00Z",
        "2026-12-17T09:00:00Z",
        "2026-12-18T11:00:00Z",
        "2026-12-18T18:00:00Z",
    ]
    cur, longest, last_d = compute_streaks_from_timestamps(
        timestamps, today=date(2026, 12, 18)
    )
    assert (cur, longest, last_d) == (3, 3, date(2026, 12, 18))


# ---------------------------------------------------------------------------
# API tests (with dependency overrides & fake clients — unit tests only)
# ---------------------------------------------------------------------------
@pytest.fixture
def test_client(monkeypatch):
    fake_tables = {
        "modules": [
            {
                "id": "swe-day-01",
                "role": "Software Engineer",
                "day": 1,
                "difficulty": "Warm-up",
                "title": "Reverse a String",
                "estimated_minutes": 5,
                "video_url": "https://www.youtube.com/embed/dQw4w9WgXcQ",
                "cheat_sheet": ["Tip 1"],
                "task_prompt": "Reverse a string without built-ins.",
                "is_active": True,
            }
        ],
        "rep_logs": [],
        "profiles": [],
    }
    fake_db = _FakeDB(fake_tables)

    fake_ai = SimpleNamespace(
        models=SimpleNamespace(
            generate_content=lambda **_kwargs: SimpleNamespace(
                text="1. Verdict\nPASS\n\n2. What you got right\nClean loop.\n\n3. One concrete upgrade\nTry two pointers."
            )
        )
    )

    monkeypatch.setattr(main, "supabase_client", fake_db)
    monkeypatch.setattr(main, "gemini_client", fake_ai)
    monkeypatch.setattr(main, "get_user_db", lambda _user: fake_db)
    # Bypass lifespan env check so unit tests run cleanly without real API keys.
    app_without_lifespan = main.app
    original_lifespan = app_without_lifespan.router.lifespan_context

    from contextlib import asynccontextmanager

    @asynccontextmanager
    async def _noop_lifespan(_app):
        yield

    app_without_lifespan.router.lifespan_context = _noop_lifespan
    try:
        with TestClient(app_without_lifespan) as client:
            yield client, fake_tables
    finally:
        app_without_lifespan.router.lifespan_context = original_lifespan
        app_without_lifespan.dependency_overrides.clear()


def test_health_reports_db_connected(test_client):
    client, _ = test_client
    res = client.get("/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["db_connected"] is True
    assert body["auth_mode"] == "supabase_jwt_rls"


def test_protected_routes_reject_unauthenticated(test_client):
    client, _ = test_client
    assert client.get("/stats").status_code == 401
    assert client.get("/modules").status_code == 401
    assert client.get("/profile").status_code == 401
    assert (
        client.post(
            "/review-rep",
            json={
                "role": "Software Engineer",
                "task_prompt": "Reverse a string",
                "user_code": "print('hi')",
                "energy_mode": "Normal",
            },
        ).status_code
        == 401
    )


def test_review_rep_validation_rejects_blank_code(test_client):
    client, _ = test_client
    main.app.dependency_overrides[main.get_current_user] = lambda: main.AuthenticatedUser(
        user_id="user-a", email="a@example.com", access_token="tok-a"
    )
    res = client.post(
        "/review-rep",
        json={
            "module_id": "swe-day-01",
            "role": "Software Engineer",
            "task_prompt": "Reverse a string",
            "user_code": "   ",
            "energy_mode": "Normal",
        },
    )
    assert res.status_code == 422


def test_review_rep_persists_and_scopes_stats_per_user(test_client):
    client, tables = test_client
    user_a = main.AuthenticatedUser(
        user_id="user-a", email="a@example.com", access_token="tok-a"
    )
    user_b = main.AuthenticatedUser(
        user_id="user-b", email="b@example.com", access_token="tok-b"
    )

    main.app.dependency_overrides[main.get_current_user] = lambda: user_a
    post_res = client.post(
        "/review-rep",
        json={
            "module_id": "swe-day-01",
            "role": "Software Engineer",
            "task_prompt": "Reverse a string without built-ins.",
            "user_code": "def rev(s): return ''.join(s[i] for i in range(len(s)-1,-1,-1))",
            "energy_mode": "Normal",
        },
    )
    assert post_res.status_code == 200
    body = post_res.json()
    assert body["verdict"] == "PASS"
    assert body["reps_logged"] == 1
    assert body["confidence_after"] == 25
    assert body["current_streak"] == 1
    assert len(tables["rep_logs"]) == 1

    # User A sees their rep; User B cannot see User A's rep.
    assert client.get("/stats").json()["reps_logged"] == 1
    main.app.dependency_overrides[main.get_current_user] = lambda: user_b
    stats_b = client.get("/stats").json()
    assert stats_b["reps_logged"] == 0
    assert stats_b["recent_reps"] == []
