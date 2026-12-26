import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
registerHooks({ resolve: (s, c, next) => { try { return next(s, c); } catch { return next(s + ".ts", c); } } });
const { gradeSpec } = await import("../lib/grading.ts");
const { L1, L2, G1 } = await import("../data/specs.ts");

const ST = "systemctl status postgresql", GO = "sudo systemctl start postgresql";
const C = 'git commit -m "Add login"';
const cases = [
  ["L1 model", L1, ["mkdir project", "cd project", "mkdir backup", "touch notes.txt"], 100],
  ["L1 absolute paths", L1, ["mkdir /home/user/project", "cd ~/project", "mkdir /home/user/project/backup", "touch notes.txt"], 100],
  ["L1 incomplete", L1, ["mkdir project", "cd project", "mkdir backup"], 75],
  ["L1 wrong name", L1, ["mkdir proj", "cd proj", "mkdir backup", "touch notes.txt"], 0],
  ["L2 model", L2, [ST, GO, ST], 100],
  ["L2 .service", L2, [ST + ".service", GO + ".service", ST + ".service"], 100],
  ["L2 no first check", L2, [GO, ST], 80],
  ["L2 failed start keeps method", L2, [ST, "systemctl start postgresql", ST], 20],
  ["L2 repeated command", L2, [ST, ST, ST], 20],
  ["L2 unsupported keeps earlier", L2, [ST, "foo"], 20],
  ["G1 model", G1, ["git status", "git add login.py", C], 100],
  ["G1 no status", G1, ["git add login.py", C], 70],
  ["G1 debug.log committed", G1, ["git status", "git add .", C], 40],
  ["G1 removed later still violates", G1, ["git status", "git add .", C, "git rm debug.log", 'git commit -m "Remove log"'], 40],
  ["G1 corrected before commit", G1, ["git status", "git add .", "git rm debug.log", "touch debug.log", C], 100],
  ["G1 nothing", G1, [], 0],
];
for (const [name, spec, cmds, want] of cases) test(name, () => assert.equal(gradeSpec(spec, cmds).score, want));
test("replay is isolated", () => { gradeSpec(L2, [GO]); assert.equal(gradeSpec(L2, []).score, 0); });
