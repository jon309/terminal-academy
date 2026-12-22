import type { State } from "./linux";

export type Question = {
  level: "Beginner" | "Intermediate" | "Advanced";
  text: string;
  files?: Record<string, string | null>;
  services?: Record<string, boolean>;
  steps: RegExp[]; // المنهج المطلوب بالترتيب
  goal?: (s: State) => boolean;
  hint: string;
  start?: string; // مجلد البداية
};
export type Entry = { cmd: string; ok: boolean };

export function grade(q: Question, state: State, log: Entry[]) {
  const done = log.filter((e) => e.ok).map((e) => e.cmd.trim().replace(/\s+/g, " "));
  const present = q.steps.filter((r) => done.some((c) => r.test(c))).length;
  let ordered = 0;
  for (const c of done) if (q.steps[ordered]?.test(c)) ordered++;
  const n = q.steps.length;
  const result = q.goal ? q.goal(state) : q.steps[n - 1] && done.some((c) => q.steps[n - 1].test(c));
  const parts = {
    result: result ? 50 : 0,
    commands: Math.round((25 * present) / n),
    order: Math.round((25 * ordered) / n),
  };
  const score = parts.result + parts.commands + parts.order;
  const mistake = score === 100 ? "" : !result ? "لم تحقق النتيجة المطلوبة." : present < n ? "وصلت إلى النتيجة لكنك تجاوزت خطوة من المنهج المطلوب." : "الأوامر صحيحة لكن ترتيبها غير منهجي.";
  return { parts, score, mistake };
}
