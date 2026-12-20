import { IconCircleX, IconRepeat } from "@tabler/icons-react";
import type { AcademicSummary, ClassRepeat, RepeatLimit } from "@/types/student";

const panel =
  "bg-danger-soft/60 rounded-[var(--radius-xl)] border border-[color-mix(in_oklch,var(--destructive)_22%,transparent)] p-4 sm:p-5";

/** Tells a student they repeat a class, where, and why the old year no longer counts. */
export function RepeatNotice({ repeats, message }: { repeats: ClassRepeat[]; message?: string }) {
  if (!repeats.length) return null;
  return (
    <>
      {repeats.map((r) => {
        const where = [r.toClassLevel?.name, r.toSession?.name].filter(Boolean).join(", ");
        return (
          <section key={r.id} className={panel}>
            <div className="flex items-start gap-3">
              <IconRepeat className="text-danger mt-0.5 size-5 shrink-0" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{r.label}</p>
                <p className="mt-1 text-sm">
                  You repeat every course of {r.classLevel?.name ?? "the class"}
                  {r.session?.name ? ` (${r.session.name})` : ""}
                  {where ? ` in ${where}` : ""}. The old results stay on your record but don&apos;t count towards your CGPA.
                </p>
                {r.failedCourses.length ? (
                  <p className="text-muted-foreground mt-1 text-sm">
                    Failed: <span className="num">{r.failedCourses.join(", ")}</span>
                  </p>
                ) : null}
                {message ? <p className="mt-2 text-sm whitespace-pre-line">{message}</p> : null}
              </div>
            </div>
          </section>
        );
      })}
    </>
  );
}

/** Tells a student they reached the limit of failed courses, before the school has confirmed the repeat. */
export function MustRepeatNotice({ limits }: { limits: RepeatLimit[] }) {
  if (!limits.length) return null;
  return (
    <>
      {limits.map((m) => (
        <section key={m.session.id} className={panel}>
          <div className="flex items-start gap-3">
            <IconRepeat className="text-danger mt-0.5 size-5 shrink-0" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{m.label}</p>
              <p className="mt-1 text-sm">
                You failed <span className="num">{m.failedCount}</span> courses in{" "}
                <span className="num">{m.session.name}</span>. Failing <span className="num">{m.threshold}</span>{" "}
                or more means repeating the class, so these courses can&apos;t be resat.
              </p>
              <p className="text-muted-foreground mt-1 text-sm">
                Failed: <span className="num">{m.courses.join(", ")}</span>
              </p>
              <p className="mt-2 text-sm">
                The school will confirm the class and session you join. Ask the school if you think this is wrong.
              </p>
            </div>
          </div>
        </section>
      ))}
    </>
  );
}

/** Courses failed with no resit left, each with the reason the school gave. */
export function FailedCourses({ courses }: { courses: AcademicSummary["outstanding"] }) {
  if (!courses.length) return null;
  return (
    <section className={panel}>
      <div className="flex items-start gap-3">
        <IconCircleX className="text-danger mt-0.5 size-5 shrink-0" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">
            {courses.length === 1 ? "1 failed course" : `${courses.length} failed courses`} with no resit
          </p>
          <ul className="mt-2 flex flex-col gap-1 text-sm">
            {courses.map((c) => (
              <li key={c.courseId}>
                <span className="num font-semibold">{c.code}</span> {c.name}
                {c.failReason ? <span className="text-muted-foreground"> · {c.failReason}</span> : null}
              </li>
            ))}
          </ul>
          <p className="text-muted-foreground mt-2 text-sm">Ask the school if you think this is wrong.</p>
        </div>
      </div>
    </section>
  );
}
