import { apiGet, apiPost } from "@/lib/api/client";

export type LmsRisk = "inactive" | "not_started" | "failing_quizzes";

export type LmsCourse = {
  courseId: string;
  title: string;
  enrolledAt?: string;
  progressPercent?: number;
  lessonsCompleted?: number;
  lessonsTotal?: number;
  completedAt?: string | null;
  daysToComplete?: number | null;
  lastActivityAt?: string | null;
  avgQuizScore?: number | null;
  atRisk?: boolean;
  riskReasons?: LmsRisk[];
};

/** GET /student/me/lms: { enabled: false } when the school has no LMS. */
export type LmsSummary = {
  enabled: boolean;
  academyUrl?: string | null;
  academyName?: string | null;
  linked?: boolean;
  unavailable?: boolean;
  message?: string;
  lastActiveAt?: string | null;
  lastLoginAt?: string | null;
  atRisk?: boolean;
  riskReasons?: LmsRisk[];
  videoWatchedSeconds?: number;
  courses?: LmsCourse[];
  quizzes?: { attempts: number; avgScore: number | null; passRate: number | null; quizzesPassed: number } | null;
  exams?: { examId: string; title: string; attempts: number; bestScore: number | null; passed: boolean }[];
  assignments?: { submitted: number; graded: number; avgGradePercent: number | null } | null;
  certificates?: { serial: string; name: string; courseId: string | null; issuedAt: string }[];
};

type Envelope<T> = { ok?: boolean; data?: T; message?: string };

export async function fetchLms() {
  const res = await apiGet<Envelope<LmsSummary>>("/api/v1/student/me/lms");
  if (!res.ok) return { ok: false as const, data: null, message: res.message };
  return { ok: true as const, data: res.data?.data ?? { enabled: false }, message: res.message };
}

/** A one-time sign-in link, minted only when the student clicks. */
export async function launchLms() {
  const res = await apiPost<Envelope<{ url: string; expiresAt: string }>>("/api/v1/student/me/lms/launch", {});
  if (!res.ok) return { ok: false as const, data: null, message: res.message };
  return { ok: true as const, data: res.data?.data ?? null, message: res.message };
}
