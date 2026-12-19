import os
import re
from contextlib import asynccontextmanager
from dataclasses import dataclass
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Literal

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from google import genai
from pydantic import BaseModel, Field, field_validator
from supabase import Client, create_client

from streak import compute_streaks_from_timestamps, compute_updated_streak

# Load backend/.env regardless of the current working directory.
BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

REQUIRED_ENV_VARS = ("GEMINI_API_KEY", "SUPABASE_URL", "SUPABASE_KEY")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.8-flash")
REP_TABLE = os.getenv("SUPABASE_REP_TABLE", "rep_logs")
MODULES_TABLE = os.getenv("SUPABASE_MODULES_TABLE", "modules")
PROFILES_TABLE = os.getenv("SUPABASE_PROFILES_TABLE", "profiles")
ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv("ALLOWED_ORIGINS", "http://localhost:3000").split(",")
    if origin.strip()
]
BASE_CONFIDENCE = 15

EnergyMode = Literal["Low Energy", "Normal", "Beast Mode"]
TargetRole = Literal["Software Engineer", "Data Analyst", "AI Engineer"]
DifficultyTier = Literal["Warm-up", "Working Set", "PR"]
Verdict = Literal["PASS", "RETRY", "UNKNOWN"]

# Runtime base clients initialized after strict env validation.
gemini_client: genai.Client | None = None
supabase_client: Client | None = None


@dataclass(frozen=True)
class AuthenticatedUser:
    user_id: str
    email: str | None
    access_token: str


def validate_required_env() -> dict[str, str]:
    """Validate required env vars without ever logging or exposing their values."""
    missing = [name for name in REQUIRED_ENV_VARS if not os.getenv(name, "").strip()]
    if missing:
        raise RuntimeError(
            f"Missing required environment variable(s) in backend/.env: {', '.join(missing)}"
        )
    return {name: os.environ[name].strip() for name in REQUIRED_ENV_VARS}


@asynccontextmanager
async def lifespan(_: FastAPI):
    global gemini_client, supabase_client
    env = validate_required_env()
    gemini_client = genai.Client(api_key=env["GEMINI_API_KEY"])
    supabase_client = create_client(env["SUPABASE_URL"], env["SUPABASE_KEY"])
    yield


app = FastAPI(title="IronMind API", version="0.3.0", lifespan=lifespan)

# Strict CORS allowlist; never combine "*" with credentials.
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)


# ---------------------------------------------------------------------------
# Pydantic Models
# ---------------------------------------------------------------------------
class HealthResponse(BaseModel):
    status: Literal["ok", "degraded"]
    app: str
    db_connected: bool
    db_table: str
    auth_mode: str
    db_error: str | None = None
    gemini_configured: bool


class RepSubmission(BaseModel):
    module_id: str | None = Field(default=None, max_length=64)
    role: TargetRole = "Software Engineer"
    task_prompt: str = Field(min_length=5, max_length=2000)
    user_code: str = Field(min_length=1, max_length=12000)
    energy_mode: EnergyMode = "Normal"

    @field_validator("task_prompt", "user_code")
    @classmethod
    def must_not_be_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Field cannot be empty or whitespace only.")
        return value

    @field_validator("module_id")
    @classmethod
    def normalize_module_id(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class RepHistoryItem(BaseModel):
    id: str
    module_id: str | None = None
    role: TargetRole
    energy_mode: EnergyMode
    task_prompt: str
    user_code: str
    verdict: Verdict
    feedback: str
    confidence_after: int
    created_at: str


class RepReviewResponse(BaseModel):
    id: str
    module_id: str | None = None
    role: TargetRole
    energy_mode: EnergyMode
    verdict: Verdict
    feedback: str
    confidence_after: int
    reps_logged: int
    current_streak: int
    longest_streak: int
    created_at: str


class StatsResponse(BaseModel):
    reps_logged: int
    confidence: int
    current_streak: int
    longest_streak: int
    recent_reps: list[RepHistoryItem]


class ModuleItem(BaseModel):
    id: str
    role: TargetRole
    day: int
    difficulty: DifficultyTier
    title: str
    estimated_minutes: int
    video_url: str
    cheat_sheet: list[str]
    task_prompt: str


class ModulesResponse(BaseModel):
    role: TargetRole | None = None
    modules: list[ModuleItem]


class ProfileRepItem(BaseModel):
    id: str
    module_id: str | None = None
    module_title: str | None = None
    difficulty: DifficultyTier | None = None
    role: TargetRole
    energy_mode: EnergyMode
    verdict: Verdict
    confidence_after: int
    feedback: str
    created_at: str


class ProfileResponse(BaseModel):
    user_id: str
    email: str | None = None
    display_name: str
    target_role: TargetRole
    confidence_score: int
    reps_logged: int
    passed_reps: int
    current_streak: int
    longest_streak: int
    difficulty_counts: dict[str, int]
    role_counts: dict[str, int]
    completed_reps: list[ProfileRepItem]


# ---------------------------------------------------------------------------
# Auth & Client Dependencies
# ---------------------------------------------------------------------------
def _get_base_clients() -> tuple[genai.Client, Client]:
    if gemini_client is None or supabase_client is None:
        raise HTTPException(
            status_code=500,
            detail="Backend clients are not initialized. Check required env vars.",
        )
    return gemini_client, supabase_client


def get_current_user(
    authorization: str | None = Header(default=None),
) -> AuthenticatedUser:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(
            status_code=401,
            detail="Authentication required. Provide a valid Bearer access token.",
        )

    token = authorization.split(" ", 1)[1].strip()
    if not token:
        raise HTTPException(status_code=401, detail="Empty Bearer token.")

    _, base_db = _get_base_clients()
    try:
        user_res = base_db.auth.get_user(token)
        user = getattr(user_res, "user", None)
    except Exception as exc:
        raise HTTPException(
            status_code=401,
            detail=f"Invalid or expired access token: {exc}",
        ) from exc

    if user is None or not getattr(user, "id", None):
        raise HTTPException(status_code=401, detail="Invalid authentication token.")

    return AuthenticatedUser(
        user_id=str(user.id),
        email=getattr(user, "email", None),
        access_token=token,
    )


def get_user_db(user: AuthenticatedUser) -> Client:
    """Create a per-request Supabase client scoped with the user's JWT so RLS applies."""
    url = os.getenv("SUPABASE_URL", "").strip()
    key = os.getenv("SUPABASE_KEY", "").strip()
    if not url or not key:
        raise HTTPException(
            status_code=500,
            detail="Supabase environment variables are not configured.",
        )
    client = create_client(url, key)
    client.postgrest.auth(user.access_token)
    return client


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
def _extract_verdict(feedback: str) -> Verdict:
    match = re.search(r"verdict[^a-zA-Z]*(PASS|RETRY)", feedback, flags=re.IGNORECASE)
    if match:
        return match.group(1).upper()  # type: ignore[return-value]
    upper = feedback.upper()
    if "PASS" in upper and "RETRY" not in upper:
        return "PASS"
    if "RETRY" in upper and "PASS" not in upper:
        return "RETRY"
    return "UNKNOWN"


def _compute_next_confidence(current_confidence: int, verdict: Verdict) -> int:
    # Gym-style progressive overload: completed reps build confidence; retries still earn effort credit.
    delta = 10 if verdict == "PASS" else 3
    return min(100, current_confidence + delta)


def _fetch_user_rep_stats(
    db: Client, user_id: str, limit: int = 10
) -> tuple[int, int, int, int, list[dict]]:
    response = (
        db.table(REP_TABLE)
        .select(
            "id,module_id,role,energy_mode,task_prompt,user_code,verdict,feedback,confidence_after,created_at",
            count="exact",
        )
        .eq("user_id", user_id)
        .order("created_at", desc=True)
        .limit(limit)
        .execute()
    )
    rows = response.data or []
    total = response.count if response.count is not None else len(rows)
    confidence = rows[0]["confidence_after"] if rows else BASE_CONFIDENCE

    # Fetch timestamps for accurate streak calculation without double-counting same-day reps.
    ts_res = (
        db.table(REP_TABLE)
        .select("created_at")
        .eq("user_id", user_id)
        .order("created_at", desc=False)
        .execute()
    )
    timestamps = [r["created_at"] for r in (ts_res.data or []) if r.get("created_at")]
    current_streak, longest_streak, _ = compute_streaks_from_timestamps(timestamps)
    return total, confidence, current_streak, longest_streak, rows


def _sync_profile_after_rep(
    db: Client,
    user: AuthenticatedUser,
    confidence_after: int,
    role: TargetRole,
    rep_date: date,
) -> tuple[int, int]:
    """Read/create profile row and update confidence + streak atomically per rep date."""
    prof_res = (
        db.table(PROFILES_TABLE)
        .select("id,current_streak,longest_streak,last_rep_date")
        .eq("id", user.user_id)
        .limit(1)
        .execute()
    )
    existing = prof_res.data[0] if prof_res.data else None

    last_date: date | None = None
    if existing and existing.get("last_rep_date"):
        last_date = date.fromisoformat(str(existing["last_rep_date"]))

    cur_streak, long_streak, new_last = compute_updated_streak(
        last_rep_date=last_date,
        current_streak=int(existing["current_streak"]) if existing else 0,
        longest_streak=int(existing["longest_streak"]) if existing else 0,
        rep_date=rep_date,
    )

    display_name = (user.email.split("@", 1)[0] if user.email else "IronMind Builder")
    profile_payload = {
        "id": user.user_id,
        "target_role": role,
        "confidence_score": confidence_after,
        "current_streak": cur_streak,
        "longest_streak": long_streak,
        "last_rep_date": new_last.isoformat(),
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }

    if existing:
        db.table(PROFILES_TABLE).update(profile_payload).eq("id", user.user_id).execute()
    else:
        profile_payload["display_name"] = display_name
        db.table(PROFILES_TABLE).insert(profile_payload).execute()

    return cur_streak, long_streak


def _build_coach_prompt(data: RepSubmission) -> str:
    return f"""
You are IronMind Coach — a sharp, supportive, no-fluff {data.role} mentor.
Brand ethos: "No empty hype. Just daily reps."
The student is currently in '{data.energy_mode}' mode:
- 'Low Energy': warm, concise, 5-min warm-up tone.
- 'Normal': focused, direct, 15-min working-set tone.
- 'Beast Mode': high-bar, crisp, 25-min PR-sprint tone (push edge cases & complexity).

Task they were given:
{data.task_prompt}

Their submitted code/logic:
{data.user_code}

Respond in EXACTLY these 3 short sections:
1. Verdict (write PASS or RETRY)
2. What you got right (1-2 lines max)
3. One concrete upgrade or fix (punchy, actionable, zero long lectures)
""".strip()


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------
@app.get("/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    db_connected = False
    db_error: str | None = None

    if supabase_client is not None:
        try:
            supabase_client.table(MODULES_TABLE).select("id").limit(1).execute()
            db_connected = True
        except Exception as exc:
            # PostgREST/RLS may return 401/42501 when anon queries authenticated-only tables;
            # treat missing table (PGRST205) or network failure honestly as disconnected.
            err_text = str(exc)
            if "42501" in err_text or "permission denied" in err_text.lower():
                db_connected = True
                db_error = None
            else:
                db_error = err_text
    else:
        db_error = "Supabase client not initialized."

    return HealthResponse(
        status="ok" if db_connected else "degraded",
        app="IronMind Backend",
        db_connected=db_connected,
        db_table=REP_TABLE,
        auth_mode="supabase_jwt_rls",
        db_error=db_error,
        gemini_configured=gemini_client is not None,
    )


@app.get("/modules", response_model=ModulesResponse)
def get_modules(
    role: TargetRole | None = None,
    user: AuthenticatedUser = Depends(get_current_user),
) -> ModulesResponse:
    db = get_user_db(user)
    try:
        query = (
            db.table(MODULES_TABLE)
            .select(
                "id,role,day,difficulty,title,estimated_minutes,video_url,cheat_sheet,task_prompt"
            )
            .eq("is_active", True)
        )
        if role is not None:
            query = query.eq("role", role)
        response = query.order("day", desc=False).execute()
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Database error reading modules from '{MODULES_TABLE}': {exc}",
        ) from exc

    rows = response.data or []
    return ModulesResponse(
        role=role,
        modules=[ModuleItem(**row) for row in rows],
    )


@app.get("/stats", response_model=StatsResponse)
def get_stats(
    user: AuthenticatedUser = Depends(get_current_user),
) -> StatsResponse:
    db = get_user_db(user)
    try:
        reps_logged, confidence, current_streak, longest_streak, rows = (
            _fetch_user_rep_stats(db, user.user_id, limit=10)
        )
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Database error reading stats from '{REP_TABLE}': {exc}",
        ) from exc

    return StatsResponse(
        reps_logged=reps_logged,
        confidence=confidence,
        current_streak=current_streak,
        longest_streak=longest_streak,
        recent_reps=[RepHistoryItem(**row) for row in rows],
    )


@app.get("/profile", response_model=ProfileResponse)
def get_profile(
    user: AuthenticatedUser = Depends(get_current_user),
) -> ProfileResponse:
    db = get_user_db(user)
    try:
        prof_res = (
            db.table(PROFILES_TABLE)
            .select(
                "id,display_name,target_role,confidence_score,current_streak,longest_streak"
            )
            .eq("id", user.user_id)
            .limit(1)
            .execute()
        )
        profile = prof_res.data[0] if prof_res.data else None

        reps_res = (
            db.table(REP_TABLE)
            .select(
                "id,module_id,role,energy_mode,verdict,feedback,confidence_after,created_at"
            )
            .eq("user_id", user.user_id)
            .order("created_at", desc=True)
            .execute()
        )
        reps = reps_res.data or []

        mods_res = (
            db.table(MODULES_TABLE).select("id,title,difficulty").execute()
        )
        module_map = {m["id"]: m for m in (mods_res.data or [])}
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Database error reading proof-of-work profile: {exc}",
        ) from exc

    timestamps = [r["created_at"] for r in reps if r.get("created_at")]
    cur_streak, long_streak, _ = compute_streaks_from_timestamps(timestamps)

    difficulty_counts = {"Warm-up": 0, "Working Set": 0, "PR": 0}
    role_counts: dict[str, int] = {}
    passed_reps = 0
    completed: list[ProfileRepItem] = []

    for r in reps:
        mod = module_map.get(r.get("module_id") or "")
        diff = mod.get("difficulty") if mod else None
        if diff in difficulty_counts:
            difficulty_counts[diff] += 1
        role_name = r["role"]
        role_counts[role_name] = role_counts.get(role_name, 0) + 1
        if r.get("verdict") == "PASS":
            passed_reps += 1

        completed.append(
            ProfileRepItem(
                id=str(r["id"]),
                module_id=r.get("module_id"),
                module_title=mod.get("title") if mod else None,
                difficulty=diff,
                role=r["role"],
                energy_mode=r["energy_mode"],
                verdict=r["verdict"],
                confidence_after=r["confidence_after"],
                feedback=r["feedback"],
                created_at=str(r["created_at"]),
            )
        )

    fallback_name = user.email.split("@", 1)[0] if user.email else "IronMind Builder"
    latest_conf = reps[0]["confidence_after"] if reps else BASE_CONFIDENCE

    return ProfileResponse(
        user_id=user.user_id,
        email=user.email,
        display_name=(profile or {}).get("display_name") or fallback_name,
        target_role=(profile or {}).get("target_role") or "Software Engineer",
        confidence_score=(profile or {}).get("confidence_score") or latest_conf,
        reps_logged=len(reps),
        passed_reps=passed_reps,
        current_streak=cur_streak,
        longest_streak=max(long_streak, int((profile or {}).get("longest_streak") or 0)),
        difficulty_counts=difficulty_counts,
        role_counts=role_counts,
        completed_reps=completed,
    )


@app.post("/review-rep", response_model=RepReviewResponse)
def review_rep(
    data: RepSubmission,
    user: AuthenticatedUser = Depends(get_current_user),
) -> RepReviewResponse:
    ai, _ = _get_base_clients()
    db = get_user_db(user)

    # 1. Read user-scoped current state from DB first (fails fast before spending Gemini tokens).
    try:
        current_reps, current_confidence, _, _, _ = _fetch_user_rep_stats(
            db, user.user_id, limit=1
        )
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Database error reading '{REP_TABLE}' before review: {exc}",
        ) from exc

    # 2. Call Gemini for real 3-part feedback (never mock on failure).
    try:
        ai_response = ai.models.generate_content(
            model=GEMINI_MODEL,
            contents=_build_coach_prompt(data),
        )
        feedback = (ai_response.text or "").strip()
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Gemini API review failed: {exc}",
        ) from exc

    if not feedback:
        raise HTTPException(
            status_code=502,
            detail="Gemini API returned an empty response.",
        )

    verdict = _extract_verdict(feedback)
    confidence_after = _compute_next_confidence(current_confidence, verdict)

    # 3. Persist real user-scoped submission + review in Supabase under RLS.
    record = {
        "user_id": user.user_id,
        "module_id": data.module_id,
        "role": data.role,
        "energy_mode": data.energy_mode,
        "task_prompt": data.task_prompt,
        "user_code": data.user_code,
        "verdict": verdict,
        "feedback": feedback,
        "confidence_after": confidence_after,
    }
    try:
        insert_res = db.table(REP_TABLE).insert(record).execute()
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Database error saving rep to '{REP_TABLE}': {exc}",
        ) from exc

    if not insert_res.data:
        raise HTTPException(
            status_code=500,
            detail=f"Database insert into '{REP_TABLE}' returned no row.",
        )

    saved = insert_res.data[0]
    rep_date = datetime.fromisoformat(
        str(saved["created_at"]).replace("Z", "+00:00")
    ).astimezone(timezone.utc).date()

    try:
        cur_streak, long_streak = _sync_profile_after_rep(
            db=db,
            user=user,
            confidence_after=confidence_after,
            role=data.role,
            rep_date=rep_date,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Rep saved, but failed updating profile streak in '{PROFILES_TABLE}': {exc}",
        ) from exc

    return RepReviewResponse(
        id=str(saved["id"]),
        module_id=saved.get("module_id"),
        role=saved["role"],
        energy_mode=saved["energy_mode"],
        verdict=saved["verdict"],
        feedback=saved["feedback"],
        confidence_after=saved["confidence_after"],
        reps_logged=current_reps + 1,
        current_streak=cur_streak,
        longest_streak=long_streak,
        created_at=str(saved["created_at"]),
    )
