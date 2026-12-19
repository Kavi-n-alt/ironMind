import type {
  ModulesResponse,
  ProfileResponse,
  RepReviewResponse,
  RepSubmissionPayload,
  StatsResponse,
  TargetRole,
} from "./types";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"
).replace(/\/+$/, "");

async function parseErrorDetail(res: Response): Promise<string> {
  try {
    const body = await res.json();
    if (typeof body?.detail === "string") return body.detail;
    if (Array.isArray(body?.detail)) {
      return body.detail
        .map((item: { msg?: string }) => item?.msg || "Validation error")
        .join("; ");
    }
  } catch {
    // Non-JSON error body
  }
  return `Request failed with HTTP ${res.status}`;
}

async function apiFetch<T>(
  path: string,
  accessToken: string,
  init?: RequestInit
): Promise<T> {
  const headers = new Headers(init?.headers);
  headers.set("Authorization", `Bearer ${accessToken}`);

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers,
      cache: "no-store",
    });
  } catch {
    throw new Error(
      `Cannot reach IronMind backend at ${API_BASE_URL}. Make sure FastAPI is running on port 8000.`
    );
  }

  if (!res.ok) {
    throw new Error(await parseErrorDetail(res));
  }

  return (await res.json()) as T;
}

export function fetchStats(accessToken: string): Promise<StatsResponse> {
  return apiFetch<StatsResponse>("/stats", accessToken);
}

export function fetchModules(
  role: TargetRole,
  accessToken: string
): Promise<ModulesResponse> {
  const params = new URLSearchParams({ role });
  return apiFetch<ModulesResponse>(`/modules?${params.toString()}`, accessToken);
}

export function fetchProfile(accessToken: string): Promise<ProfileResponse> {
  return apiFetch<ProfileResponse>("/profile", accessToken);
}

export function submitRep(
  payload: RepSubmissionPayload,
  accessToken: string
): Promise<RepReviewResponse> {
  return apiFetch<RepReviewResponse>("/review-rep", accessToken, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}
