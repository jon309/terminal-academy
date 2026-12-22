export type Node = { dir: boolean; text: string; mode: string; owner: string };
export type State = { cwd: string; fs: Record<string, Node>; services: Record<string, boolean> };
export const HOME = "/home/user";
export const dir = (): Node => ({ dir: true, text: "", mode: "755", owner: "user" });
export const file = (text = ""): Node => ({ dir: false, text, mode: "644", owner: "user" });
export function createState(files: Record<string, string | null> = {}, services: Record<string, boolean> = {}): State {
  const fs: State["fs"] = { "/": dir(), "/home": dir(), [HOME]: dir() };
  for (const [p, t] of Object.entries(files)) fs[`${HOME}/${p}`] = t === null ? dir() : file(t);
  return { cwd: HOME, fs, services: { ...services } };
}
export function resolve(cwd: string, p: string) {
  const full = p.startsWith("~") ? HOME + p.slice(1) : p.startsWith("/") ? p : `${cwd}/${p}`;
  const out: string[] = [];
  for (const x of full.split("/")) x === ".." ? out.pop() : x && x !== "." && out.push(x);
  return "/" + out.join("/");
}
const parent = (p: string) => p.slice(0, p.lastIndexOf("/")) || "/";
const base = (p: string) => p.slice(p.lastIndexOf("/") + 1);
const under = (s: State, p: string) => Object.keys(s.fs).filter((k) => k.startsWith(p === "/" ? "/" : p + "/") && k !== p).sort();

export function run(prev: State, line: string): { state: State; out: string; ok: boolean } {
  const s = structuredClone(prev);
  try {
    return { state: s, out: exec(s, line.trim()), ok: true };
  } catch (e) {
    return { state: prev, out: (e as Error).message, ok: false };
  }
}

function exec(s: State, line: string): string {
  let t: string[] = (line.match(/"[^"]*"|'[^']*'|>>|>|[^\s>]+/g) ?? []).map((x) => x.replace(/^(["'])(.*)\1$/, "$2"));
  const root = t[0] === "sudo";
  if (root) t = t.slice(1);
  let redirect: [string, string] | null = null;
  const r = t.findIndex((x) => x === ">" || x === ">>");
  if (r >= 0) {
    if (!t[r + 1]) throw new Error("bash: syntax error");
    redirect = [t[r], t[r + 1]];
    t = t.slice(0, r);
  }
  const [cmd, ...rest] = t;
  const flags = rest.filter((x) => x.startsWith("-")).join("");
  const args = rest.filter((x) => !x.startsWith("-"));
  const path = (a: string) => resolve(s.cwd, a);
  const get = (a?: string) => {
    if (!a) throw new Error(`${cmd}: missing operand`);
    const n = s.fs[path(a)];
    if (!n) throw new Error(`${cmd}: ${a}: No such file or directory`);
    return n;
  };
  const read = (a?: string) => {
    const n = get(a);
    if (n.dir) throw new Error(`${cmd}: ${a}: Is a directory`);
    return n.text;
  };
  const put = (a: string, n: Node) => {
    const p = path(a);
    if (!s.fs[parent(p)]?.dir) throw new Error(`${cmd}: ${a}: No such file or directory`);
    s.fs[p] = n;
  };
  const remove = (p: string) => [p, ...under(s, p)].forEach((k) => delete s.fs[k]);
  let out = "";
  switch (cmd) {
    case undefined: case "clear": break;
    case "pwd": out = s.cwd; break;
    case "whoami": out = root ? "root" : "user"; break;
    case "cd": {
      const a = args[0] ?? "~";
      if (!get(a).dir) throw new Error(`cd: ${a}: Not a directory`);
      s.cwd = path(a);
      break;
    }
    case "ls": {
      const a = args[0] ?? ".";
      const n = get(a), p = path(a);
      let list = n.dir ? under(s, p).filter((k) => parent(k) === p) : [p];
      if (!flags.includes("a")) list = list.filter((k) => !base(k).startsWith("."));
      out = list.map((k) => {
        const x = s.fs[k];
        const perm = [...x.mode].map((d) => ["r", "w", "x"].map((c, i) => (+d & (4 >> i) ? c : "-")).join("")).join("");
        return flags.includes("l") ? `${x.dir ? "d" : "-"}${perm} ${x.owner} ${base(k)}` : base(k);
      }).join(flags.includes("l") ? "\n" : "  ");
      break;
    }
    case "mkdir": case "touch":
      if (!args.length) throw new Error(`${cmd}: missing operand`);
      for (const a of args) {
        if (!s.fs[path(a)]) put(a, cmd === "mkdir" ? dir() : file());
        else if (cmd === "mkdir") throw new Error(`mkdir: ${a}: File exists`);
      }
      break;
    case "rm": case "rmdir":
      if (!args.length) throw new Error(`${cmd}: missing operand`);
      for (const a of args) {
        const n = get(a), p = path(a);
        if (cmd === "rmdir" && (!n.dir || under(s, p).length)) throw new Error(`rmdir: ${a}: not an empty directory`);
        if (cmd === "rm" && n.dir && !/r/i.test(flags)) throw new Error(`rm: ${a}: Is a directory`);
        if (s.cwd === p || s.cwd.startsWith(p + "/")) throw new Error(`${cmd}: ${a}: directory in use`);
        remove(p);
      }
      break;
    case "cp": case "mv": {
      const [a, b] = args;
      const n = get(a), from = path(a);
      if (!b) throw new Error(`${cmd}: missing destination`);
      if (cmd === "cp" && n.dir && !/r/i.test(flags)) throw new Error(`cp: -r not specified`);
      const to = s.fs[path(b)]?.dir ? resolve(path(b), base(from)) : path(b);
      if (to === from || to.startsWith(from + "/")) throw new Error(`${cmd}: invalid destination`);
      const items = [from, ...under(s, from)].map((k) => [to + k.slice(from.length), { ...s.fs[k] }] as const);
      put(to, { ...n });
      items.forEach(([k, v]) => (s.fs[k] = v));
      if (cmd === "mv") remove(from);
      break;
    }
    case "cat": out = args.length ? args.map(read).join("\n") : read(); break;
    case "head": case "tail": {
      const i = rest.indexOf("-n");
      const count = i >= 0 ? +rest[i + 1] : 10;
      const lines = read(rest[rest.length - 1]).split("\n");
      out = (cmd === "head" ? lines.slice(0, count) : lines.slice(-count)).join("\n");
      break;
    }
    case "wc": {
      const x = read(args[0]);
      const l = x ? x.split("\n").length : 0, w = x.split(/\s+/).filter(Boolean).length;
      out = flags === "-l" ? `${l} ${args[0]}` : `${l} ${w} ${x.length} ${args[0]}`;
      break;
    }
    case "grep":
      if (args.length < 2) throw new Error("grep: usage: grep PATTERN FILE");
      out = read(args[1]).split("\n").filter((l) => (flags.includes("i") ? l.toLowerCase().includes(args[0].toLowerCase()) : l.includes(args[0]))).join("\n");
      break;
    case "find": {
      const i = rest.indexOf("-name");
      const start = rest[0] && !rest[0].startsWith("-") ? rest[0] : ".";
      get(start);
      const p = path(start);
      const re = i >= 0 ? new RegExp("^" + (rest[i + 1] ?? "").replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$") : null;
      out = under(s, p).filter((k) => !re || re.test(base(k))).map((k) => start + k.slice(p.length)).join("\n");
      break;
    }
    case "echo": out = rest.join(" "); break;
    case "chmod": {
      const n = get(args[1]);
      if (args[0] === "+x") n.mode = [...n.mode].map((d) => +d | 1).join("");
      else if (/^[0-7]{3}$/.test(args[0])) n.mode = args[0];
      else throw new Error("chmod: invalid mode (use 755 or +x)");
      break;
    }
    case "chown":
      if (!root) throw new Error("chown: Operation not permitted");
      get(args[1]).owner = args[0].split(":")[0];
      break;
    case "systemctl": {
      const [action, raw = ""] = args;
      const name = raw.replace(/\.service$/, "");
      if (!(name in s.services)) throw new Error(`Unit ${raw}.service could not be found.`);
      if (action === "status") out = `${name}.service - Active: ${s.services[name] ? "active (running)" : "inactive (dead)"}`;
      else if (action === "start" || action === "stop") {
        if (!root) throw new Error("Failed: Access denied");
        s.services[name] = action === "start";
      } else throw new Error(`Unknown command verb ${action}.`);
      break;
    }
    default: throw new Error(`${cmd}: command not found (غير مدعوم في المحاكاة)`);
  }
  if (redirect) {
    const [op, a] = redirect;
    const old = op === ">>" && s.fs[path(a)] ? read(a) : "";
    put(a, file(old ? `${old}\n${out}` : out));
    return "";
  }
  return out;
}
