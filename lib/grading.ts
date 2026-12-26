import { run } from "./git";
import type { State } from "./linux";

export type Ev = { cmd: string; before: State; after: State; out: string };
export type Spec = {
  start: () => State; // حالة ابتدائية جديدة لكل تقييم
  checks: { points: number; test: (final: State) => boolean }[];
  steps: { points: number; match: (e: Ev) => boolean }[];
  violation?: (final: State) => boolean; // أثر لا يمكن التراجع عنه
};

export function gradeSpec(spec: Spec, commands: string[]) {
  let state = spec.start();
  const done = new Set<number>();
  for (const line of commands) {
    const cmd = line.trim().replace(/\s+/g, " ");
    const r = run(state, cmd);
    if (!r.ok) continue;
    const e = { cmd, before: state, after: r.state, out: r.out };
    const i = spec.steps.findIndex((s, n) => !done.has(n) && s.match(e));
    if (i >= 0) done.add(i); // أمر واحد = خطوة واحدة على الأكثر
    state = r.state;
  }
  const result = spec.checks.reduce((a, c) => a + (c.test(state) ? c.points : 0), 0);
  const method = [...done].reduce((a, i) => a + spec.steps[i].points, 0);
  const violated = !!spec.violation?.(state);
  const score = violated ? Math.min(result + method, 40) : result + method;
  return { result, method, violated, score };
}
