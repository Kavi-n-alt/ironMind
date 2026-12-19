# IronMind

> **No empty hype. Just daily reps.**

IronMind is a B2C placement-prep platform built around **gym-style progressive overload** and **mental resilience**. Instead of overwhelming students with 500-question banks or passive reels, it turns daily study into focused **Watch → Read → Implement** reps with instant AI coaching, streaks, and a proof-of-work profile.

- **v1 Role Active:** Software Engineer (`Warm-up`, `Working Set`, `PR`)
- **Scaffolded Next:** Data Analyst, AI Engineer

## Tech Stack
- **Frontend:** Next.js (App Router, TypeScript), Tailwind CSS, `@supabase/supabase-js`
- **Backend & AI:** Python, FastAPI, `google-genai` (Gemini API), strict CORS
- **Database & Auth:** Supabase (PostgreSQL, Auth, Row Level Security)

## Project Structure
```text
ironmind/
├── backend/
│   ├── sql/
│   │   ├── 001_init_schema.sql       # profiles, modules, rep_logs (+ temp demo_reps)
│   │   ├── 002_seed_modules.sql      # 3 daily Software Engineer modules
│   │   ├── 003_phase3_auth_rls.sql   # signup trigger, strict RLS, drops demo_reps
│   │   └── README.md
│   ├── tests/
│   │   └── test_api.py               # pytest unit tests (health, validation, auth, streak)
│   ├── .env.example
│   ├── main.py                       # FastAPI app (/health, /modules, /stats, /profile, /review-rep)
│   ├── requirements.txt
│   └── streak.py                     # Same-day deduplicated streak logic
├── frontend/
│   ├── app/
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   ├── page.tsx                  # IronMindDashboard
│   │   └── profile/page.tsx          # Proof-of-Work profile
│   ├── components/
│   ├── lib/
│   └── .env.example
├── .gitignore
└── README.md
```

## Database Setup (Supabase)
Run these scripts **in order** inside your Supabase Dashboard → **SQL Editor**:
1. `backend/sql/001_init_schema.sql`
2. `backend/sql/002_seed_modules.sql`
3. `backend/sql/003_phase3_auth_rls.sql` (locks down RLS, adds signup trigger, removes `demo_reps`)

## Environment Variables
1. Copy `backend/.env.example` → `backend/.env` and fill in `GEMINI_API_KEY`, `SUPABASE_URL`, `SUPABASE_KEY` (anon key).
2. Copy `frontend/.env.example` → `frontend/.env.local` and fill in `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

**Security rule:** Never place `GEMINI_API_KEY` or a Supabase `service_role` key in `frontend/`.

## Local Development
**Backend (FastAPI):**
```powershell
cd backend
.\venv\Scripts\python.exe -m pip install -r requirements.txt
.\venv\Scripts\python.exe -m uvicorn main:app --reload --port 8000
```

**Frontend (Next.js):**
```powershell
cd frontend
npm install
npm run dev
```
Open http://localhost:3000 (API docs: http://localhost:8000/docs).

## Verification Commands
```powershell
# Backend tests
backend\venv\Scripts\python.exe -m pytest backend\tests -v

# Frontend checks
npm run lint --prefix frontend
npm run build --prefix frontend
```

## Deployment Checklist
- **Supabase:** Confirm `001`, `002`, and `003` SQL migrations are applied and `demo_reps` is dropped; configure Auth Redirect URLs for your production domain.
- **Backend (Render / Railway):** Deploy `backend/` with `uvicorn main:app --host 0.0.0.0 --port $PORT`; set `GEMINI_API_KEY`, `SUPABASE_URL`, `SUPABASE_KEY`, and `ALLOWED_ORIGINS=https://your-frontend-domain`.
- **Frontend (Vercel):** Deploy `frontend/`; set `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SUPABASE_URL`, and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- **Smoke Test:** Verify `/health` (`db_connected: true`), sign up two test accounts to confirm RLS isolation, log a rep, refresh (F5), and confirm `/profile` displays updated confidence & streak.
