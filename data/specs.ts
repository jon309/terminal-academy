import type { Spec, Ev } from "../lib/grading";
import { createState, HOME } from "../lib/linux";
import { createGitState, type GitState } from "../lib/git";

const P = `${HOME}/project`;
const repo = (s: unknown) => (s as GitState).git;
const head = (s: unknown) => repo(s).commits[repo(s).branches[repo(s).head]];
const saw = (word: RegExp) => (e: Ev) => /^(sudo )?systemctl status /.test(e.cmd) && /^postgresql\.service/.test(e.out) && word.test(e.out);

export const L1: Spec = {
  start: () => createState(),
  checks: [
    { points: 20, test: (s) => !!s.fs[P]?.dir },
    { points: 25, test: (s) => !!s.fs[`${P}/backup`]?.dir },
    { points: 25, test: (s) => s.fs[`${P}/notes.txt`]?.dir === false },
  ],
  steps: [{ points: 30, match: (e) => e.before.cwd !== P && e.after.cwd === P }],
};

export const L2: Spec = {
  start: () => createState({}, { postgresql: false }),
  checks: [{ points: 60, test: (s) => s.services.postgresql }],
  steps: [{ points: 20, match: saw(/inactive/) }, { points: 20, match: saw(/active \(running\)/) }],
};

const hasLogin = (s: unknown) => !!head(s).files["login.py"];
export const G1: Spec = {
  start: () => createGitState({ changes: { "login.py": "x", "debug.log": "y" } }),
  checks: [
    { points: 45, test: (s) => hasLogin(s) && !head(s).files["debug.log"] },
    { points: 25, test: (s) => hasLogin(s) && /^(Add|Fix|Update|Remove|Refactor) \S/.test(head(s).msg) && head(s).msg.split("\n")[0].length <= 50 },
  ],
  steps: [{ points: 30, match: (e) => e.cmd.startsWith("git status") && e.out.includes("Untracked") && e.out.includes("login.py") }],
  violation: (s) => Object.values(repo(s).commits).some((c) => "debug.log" in c.files),
};
