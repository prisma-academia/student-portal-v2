"use client";

import {
  IconAlertTriangle,
  IconArrowRight,
  IconCertificate,
  IconCircleCheckFilled,
  IconExternalLink,
  IconMoodEmpty,
  IconPlayerPlay,
  IconSchool,
  IconZzz,
} from "@tabler/icons-react";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useOpenLms } from "@/components/learning/use-open-lms";
import { EmptyState } from "@/components/system/empty-state";
import { PageHeader, SectionHeading } from "@/components/system/page-header";
import { ListSkeleton } from "@/components/system/page-loader";
import { QueryErrorPanel } from "@/components/system/query-error-panel";
import { rowList, rowPad } from "@/components/system/row-list";
import { StatusPill } from "@/components/system/status-pill";
import { Button } from "@/components/ui/button";
import type { LmsCourse, LmsRisk, LmsSummary } from "@/lib/api/lms";
import { formatDate, formatRelative } from "@/lib/format";
import { useLms } from "@/lib/queries";
import { cn } from "@/lib/utils";

const NUDGE: Record<LmsRisk, { icon: ReactNode; text: string }> = {
  inactive: { icon: <IconZzz aria-hidden />, text: "No activity for a while. Pick up where you stopped." },
  not_started: { icon: <IconPlayerPlay aria-hidden />, text: "You haven't opened the first lesson yet." },
  failing_quizzes: { icon: <IconAlertTriangle aria-hidden />, text: "A quiz needs another try. Revise the lesson first." },
};

const pct = (n: number | null | undefined) => (n == null ? "—" : `${Math.round(n)}%`);

function watchTime(seconds?: number) {
  const s = seconds ?? 0;
  if (s < 60) return "0 min";
  const h = Math.floor(s / 3600);
  const m = Math.round((s % 3600) / 60);
  return h ? `${h} h ${m} min` : `${m} min`;
}

function OpenButton({ label = "Open PrismaLMS", size = "lg", variant }: { label?: string; size?: "lg" | "default" | "sm"; variant?: "outline" }) {
  const lms = useOpenLms();
  return (
    <Button size={size} variant={variant} loading={lms.busy} onClick={lms.open}>
      {lms.busy ? null : <IconExternalLink />}
      {label}
    </Button>
  );
}

function Standing({ s }: { s: LmsSummary }) {
  const courses = s.courses ?? [];
  const done = courses.filter((c) => c.completedAt).length;
  const average = courses.length ? Math.round(courses.reduce((sum, c) => sum + (c.progressPercent ?? 0), 0) / courses.length) : null;
  const items = [
    { label: "Average progress", value: average === null ? "-" : average + "%" },
    { label: "Ongoing", value: String(courses.filter(c => !c.completedAt && (c.progressPercent ?? 0) > 0).length) },
    { label: "Courses done", value: `${done}/${courses.length}` },
    { label: "Quiz average", value: pct(s.quizzes?.avgScore) },
    { label: "Certificates", value: String(s.certificates?.length ?? 0) },
    { label: "Video watched", value: watchTime(s.videoWatchedSeconds) },
  ];
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
      {items.map((i) => (
        <div key={i.label} className="min-w-0">
          <dt className="text-muted-foreground text-sm">{i.label}</dt>
          <dd className="num text-2xl leading-tight font-extrabold">{i.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function CourseRow({ c }: { c: LmsCourse }) {
  const lms = useOpenLms();
  const progress = Math.max(0, Math.min(100, c.progressPercent ?? 0));
  const risk = c.riskReasons?.[0];
  return (
    <li className={cn(rowPad, "flex items-center gap-3 py-3.5")}>
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{c.title}</p>
        <div className="mt-2 flex items-center gap-3">
          <div
            className="bg-muted h-2 flex-1 overflow-hidden rounded-full"
            role="progressbar"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${c.title} progress`}
          >
            <div className="bg-primary h-full rounded-full motion-safe:transition-[width]" style={{ width: `${progress}%` }} />
          </div>
          <span className="num w-11 text-right text-sm font-bold">{progress}%</span>
        </div>
        <p className="text-muted-foreground mt-1 text-sm">
          <span className="num">{c.lessonsCompleted ?? 0}</span> of <span className="num">{c.lessonsTotal ?? 0}</span> lessons
          {c.completedAt ? ` · completed ${formatDate(c.completedAt)}` : c.lastActivityAt ? ` · last opened ${formatRelative(c.lastActivityAt)}` : ""}
          {c.avgQuizScore != null ? (
            <>
              {" · quizzes "}
              <span className="num">{pct(c.avgQuizScore)}</span>
            </>
          ) : null}
        </p>
        {!c.completedAt && risk ? (
          <p className="text-muted-foreground mt-1.5 flex items-center gap-1.5 text-sm [&_svg]:size-4">
            {NUDGE[risk].icon}
            {NUDGE[risk].text}
          </p>
        ) : null}
      </div>
      {c.completedAt ? (
        <StatusPill tone="success">Completed</StatusPill>
      ) : (
        <Button variant="outline" className="min-h-11 shrink-0 rounded-full" loading={lms.busy} onClick={lms.open} aria-label={`Continue ${c.title}`}>
          Continue {lms.busy ? null : <IconArrowRight />}
        </Button>
      )}
    </li>
  );
}

export default function LearningPage() {
  const router = useRouter();
  const q = useLms();
  const s = q.data;

  // The school has no LMS (or hides it from students): there is nothing to show here.
  useEffect(() => {
    if (s && !s.enabled) router.replace("/");
  }, [s, router]);

  const header = (
    <PageHeader
      title="My Learning"
      description={s?.academyName ? `Your courses on ${s.academyName}. Open the LMS to keep learning.` : "Your online courses, progress and certificates."}
      actions={s?.enabled ? <OpenButton /> : undefined}
    />
  );

  if (q.isPending || (s && !s.enabled)) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <ListSkeleton rows={4} />
      </div>
    );
  }
  if (q.isError) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <QueryErrorPanel message={q.error.message} onRetry={() => q.refetch()} />
      </div>
    );
  }
  if (!s?.linked) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <EmptyState
          icon={<IconSchool />}
          title="Start learning online"
          description="Your LMS account is created the first time you open it. You'll be signed in straight away, no new password."
        >
          <OpenButton label="Open LMS for the first time" />
        </EmptyState>
      </div>
    );
  }

  const courses = [...(s.courses ?? [])].sort((a, b) => Number(Boolean(a.completedAt)) - Number(Boolean(b.completedAt)));
  const exams = s.exams ?? [];
  const certificates = s.certificates ?? [];

  return (
    <div className="flex flex-col gap-8">
      {header}

      {s.unavailable ? (
        <QueryErrorPanel message={s.message ?? "Your learning figures are not available right now."} onRetry={() => q.refetch()} />
      ) : (
        <>
          <section aria-label="Your standing">
            <Standing s={s} />
            <p className="text-muted-foreground mt-3 text-sm">
              {s.lastActiveAt ? `Last active ${formatRelative(s.lastActiveAt)}.` : "No activity yet."}
              {s.atRisk ? " Some courses need attention." : ""}
            </p>
          </section>

          <section>
            <SectionHeading title="Courses" />
            {courses.length ? (
              <ul className={rowList}>
                {courses.map((c) => (
                  <CourseRow key={c.courseId} c={c} />
                ))}
              </ul>
            ) : (
              <EmptyState icon={<IconMoodEmpty />} title="No courses yet" description="Courses your school enrols you on will appear here." />
            )}
          </section>

          {exams.length ? (
            <section>
              <SectionHeading title="Exams" />
              <ul className={rowList}>
                {exams.map((e) => (
                  <li key={e.examId} className={cn(rowPad, "flex items-center gap-3 py-3.5")}>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{e.title}</p>
                      <p className="text-muted-foreground text-sm">
                        Best score <span className="num">{pct(e.bestScore)}</span> · <span className="num">{e.attempts}</span> attempt{e.attempts === 1 ? "" : "s"}
                      </p>
                    </div>
                    <StatusPill tone={e.passed ? "success" : "danger"}>{e.passed ? "Passed" : "Not passed"}</StatusPill>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {certificates.length ? (
            <section>
              <SectionHeading title="Certificates" />
              <ul className={rowList}>
                {certificates.map((c) => (
                  <li key={c.serial} className={cn(rowPad, "flex items-center gap-3 py-3.5")}>
                    <span className="bg-primary-soft text-primary-ink grid size-11 shrink-0 place-items-center rounded-[var(--radius-md)]">
                      <IconCertificate className="size-5" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{c.name}</p>
                      <p className="text-muted-foreground text-sm">
                        <span className="num">{c.serial}</span> · issued {formatDate(c.issuedAt)}
                      </p>
                    </div>
                    <IconCircleCheckFilled className="text-success size-5 shrink-0" aria-label="Issued" />
                  </li>
                ))}
              </ul>
              <p className="text-muted-foreground mt-2 text-sm">Download your certificates from the LMS.</p>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
