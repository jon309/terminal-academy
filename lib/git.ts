import { createState, run as sh, HOME, type State } from "./linux";
import type { Question } from "./grade";

type Files = Record<string, string>;
type Commit = { msg: string; parents: string[]; files: Files };
export type Repo = { init: boolean; head: string; branches: Record<string, string>; commits: Record<string, Commit>; index: Files; remote: Record<string, string>; tags: Record<string, string> };
export type GitState = State & { git: Repo };
export type Setup = { noInit?: boolean; develop?: boolean; feature?: string; head?: string; changes?: Files };
export type GitQuestion = Question & { git: Setup };

export const filesOf = (r: Repo, b: string): Files => r.commits[r.branches[b]]?.files ?? {};
export const ancestors = (r: Repo, id?: string): string[] => (id && r.commits[id] ? [id, ...r.commits[id].parents.flatMap((p) => ancestors(r, p))] : []);
export const merged = (r: Repo, from: string, into: string) => !!r.branches[into] && ancestors(r, r.branches[into]).includes(r.branches[from]);
const work = (s: State): Files => Object.fromEntries(Object.entries(s.fs).filter(([p, n]) => !n.dir && p.startsWith(HOME + "/")).map(([p, n]) => [p.slice(HOME.length + 1), n.text]));
const diff = (a: Files, b: Files) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((p) => a[p] !== b[p]);
const set = (f: Files, p: string, v?: string) => { if (v === undefined) delete f[p]; else f[p] = v; };
const write = (s: State, p: string, v?: string) => {
  if (v === undefined) delete s.fs[`${HOME}/${p}`];
  else s.fs[`${HOME}/${p}`] = { dir: false, text: v, mode: "644", owner: "user" };
};
function commit(r: Repo, msg: string, files: Files, parents: string[]) {
  const id = (Object.keys(r.commits).length + 1).toString(16).padStart(7, "a");
  r.commits[id] = { msg, files: { ...files }, parents };
  r.branches[r.head] = id;
}
// ينقل الملفات المتعقبة من حالة إلى أخرى دون فقدان التعديلات المحلية
function move(s: GitState, from: Files, to: Files) {
  const w = work(s);
  const changed = diff(from, to);
  if (changed.some((p) => w[p] !== from[p] || s.git.index[p] !== from[p])) throw new Error("error: your local changes would be overwritten. Commit them first.");
  for (const p of changed) { write(s, p, to[p]); set(s.git.index, p, to[p]); }
}
function merge(s: GitState, id: string, msg: string, noff: boolean) {
  const r = s.git, cur = r.branches[r.head], mine = ancestors(r, cur);
  if (mine.includes(id)) return "Already up to date.";
  const ours = filesOf(r, r.head), theirs = r.commits[id].files;
  if (!noff && ancestors(r, id).includes(cur)) {
    move(s, ours, theirs);
    r.branches[r.head] = id;
    return "Fast-forward";
  }
  const base = r.commits[ancestors(r, id).find((x) => mine.includes(x))!]?.files ?? {};
  const result = { ...ours };
  for (const p of diff(base, theirs)) {
    if (ours[p] !== base[p] && ours[p] !== theirs[p]) throw new Error(`CONFLICT: ${p}`);
    set(result, p, theirs[p]);
  }
  move(s, ours, result);
  commit(r, msg, result, [cur, id]);
  return "Merge made.";
}

function git(s: GitState, a: string[]): string {
  const r = s.git, [cmd, ...rest] = a;
  const args = rest.filter((x) => !x.startsWith("-"));
  const has = (f: string) => rest.includes(f);
  if (cmd === "--version") return "git version 2.43.0";
  if (!cmd || cmd === "-h" || cmd === "help") return "usage: git <command>\n  init status add rm mv commit log branch checkout switch merge remote push pull tag";
  if (cmd === "init") { r.init = true; return "Initialized empty Git repository"; }
  if (!r.init) throw new Error("fatal: not a git repository");
  const head = filesOf(r, r.head), w = work(s);
  const need = (b?: string) => {
    if (!b || !r.branches[b]) throw new Error(`fatal: invalid reference: ${b ?? ""}`);
    return b;
  };
  const go = (b: string) => { move(s, head, filesOf(r, need(b))); r.head = b; return `Switched to branch '${b}'`; };
  const create = (b?: string, from?: string) => {
    if (!b || r.branches[b]) throw new Error(`fatal: cannot create branch '${b ?? ""}'`);
    if (!r.branches[r.head]) throw new Error("fatal: no commits yet");
    r.branches[b] = r.branches[from ? need(from) : r.head];
  };
  switch (cmd) {
    case "status": {
      const part = (title: string, list: string[]) => (list.length ? `\n${title}:\n  ${list.join("\n  ")}` : "");
      const out = part("Changes to be committed", diff(head, r.index)) + part("Changes not staged", diff(r.index, w).filter((p) => p in r.index)) + part("Untracked files", Object.keys(w).filter((p) => !(p in r.index)));
      return `On branch ${r.head}${out || "\nnothing to commit, working tree clean"}`;
    }
    case "add": {
      if (!rest.length) throw new Error("Nothing specified, nothing added.");
      const all = rest.includes(".") || has("-A");
      for (const p of all ? diff(r.index, w) : args) {
        if (!(p in w) && !(p in r.index)) throw new Error(`fatal: pathspec '${p}' did not match any files`);
        set(r.index, p, w[p]);
      }
      return "";
    }
    case "rm": case "mv": {
      const [from, to] = args;
      if (!from || !(from in r.index) || (cmd === "mv" && !to)) throw new Error(`fatal: bad source '${from ?? ""}'`);
      if (cmd === "mv") { r.index[to] = r.index[from]; write(s, to, w[from]); }
      delete r.index[from];
      write(s, from);
      return "";
    }
    case "commit": {
      const msgs = rest.flatMap((x, i) => (x === "-m" || x === "-am" ? [rest[i + 1]] : []));
      if (!msgs.length || !msgs[0]) throw new Error("error: use -m \"message\"");
      if (has("-am")) for (const p of Object.keys(r.index)) set(r.index, p, w[p]);
      if (!diff(head, r.index).length) throw new Error("nothing to commit (did you git add?)");
      commit(r, msgs.join("\n\n"), r.index, r.branches[r.head] ? [r.branches[r.head]] : []);
      return `[${r.head}] ${msgs[0]}`;
    }
    case "log": return ancestors(r, r.branches[r.head]).filter((x, i, l) => l.indexOf(x) === i).sort().reverse().map((id) => (has("--oneline") ? `${id} ${r.commits[id].msg.split("\n")[0]}` : `commit ${id}\n    ${r.commits[id].msg}`)).join("\n");
    case "branch": {
      if (has("-d") || has("-D")) {
        const b = need(args[0]);
        if (b === r.head) throw new Error("error: cannot delete the current branch");
        if (has("-d") && !merged(r, b, r.head)) throw new Error(`error: the branch '${b}' is not fully merged`);
        delete r.branches[b];
        return `Deleted branch ${b}`;
      }
      if (args[0]) { create(args[0], args[1]); return ""; }
      return Object.keys(r.branches).map((b) => (b === r.head ? "* " : "  ") + b).join("\n");
    }
    case "switch": case "checkout": {
      if (has("-c") || has("-b")) { create(args[0], args[1]); return go(args[0]); }
      return go(args[0]);
    }
    case "merge": return merge(s, r.branches[need(args[0])], `Merge branch '${args[0]}'`, has("--no-ff"));
    case "remote": return has("-v") ? "origin  git@example.com:team/app.git (fetch)\norigin  git@example.com:team/app.git (push)" : "origin";
    case "push": {
      const b = need(args[1] ?? r.head);
      r.remote[b] = r.branches[b];
      return `To origin\n  ${b} -> ${b}`;
    }
    case "pull": {
      const id = r.remote[args[1] ?? r.head];
      if (!id) throw new Error("There is no tracking information for this branch.");
      return merge(s, id, "Merge remote changes", false);
    }
    case "tag": {
      if (!args[0]) return Object.keys(r.tags).join("\n");
      r.tags[args[0]] = r.branches[r.head];
      return "";
    }
    default: throw new Error(`git: '${cmd}' is not a git command (أو غير مدعوم في المحاكاة)`);
  }
}

export function run(prev: State, line: string): { state: State; out: string; ok: boolean } {
  const t = (line.trim().match(/"[^"]*"|'[^']*'|\S+/g) ?? []).map((x) => x.replace(/^(["'])([\s\S]*)\1$/, "$2"));
  if (t[0] !== "git" || !("git" in prev)) return sh(prev, line);
  const s = structuredClone(prev) as GitState;
  try { return { state: s, out: git(s, t.slice(1)), ok: true }; }
  catch (e) { return { state: prev, out: (e as Error).message, ok: false }; }
}

export function createGitState(o: Setup): State {
  const s = createState() as GitState;
  const r: Repo = (s.git = { init: !o.noInit, head: "main", branches: {}, commits: {}, index: {}, remote: {}, tags: {} });
  const add = (p: string, v: string, msg: string) => { write(s, p, v); r.index[p] = v; commit(r, msg, r.index, r.branches[r.head] ? [r.branches[r.head]] : []); };
  if (!o.noInit) {
    add("README.md", "app", "Add README");
    r.remote.main = r.branches.main;
    if (o.develop) { r.branches.develop = r.branches.main; r.head = "develop"; add("app.py", "v1", "Add app skeleton"); r.remote.develop = r.branches.develop; }
    if (o.feature) { r.branches[o.feature] = r.branches[r.head]; r.head = o.feature; add("search.py", "search", "Add search"); }
    const target = o.head ?? "main";
    const from = filesOf(r, r.head);
    move(s, from, filesOf(r, target));
    r.head = target;
  }
  for (const [p, v] of Object.entries(o.changes ?? {})) write(s, p, v);
  return s;
}
