"use client";
import { useEffect, useRef, useState } from "react";
import { createState, HOME, type State } from "../lib/linux";
import { run, createGitState } from "../lib/git";
import { gitQuestions } from "../data/git/questions";
import { grade, type Entry, type Question } from "../lib/grade";
import { beginner } from "../data/linux/beginner";
import { intermediate } from "../data/linux/intermediate";

// لإضافة مجال جديد: أضف عنصراً هنا
const tracks = [
  { name: "Linux", questions: [...beginner, ...intermediate] },
  { name: "Git", questions: gitQuestions },
];
type Session = { state: State; log: Entry[]; screen: { prompt: string; cmd: string; out: string; ok: boolean }[] };
const fresh = (q: Question): Session => {
  const state = "git" in q ? createGitState((q as (typeof gitQuestions)[number]).git) : createState(q.files, q.services);
  if (q.start) state.cwd = q.start;
  return { state, log: [], screen: [] };
};
const prompt = (s: State) => `user@linux:${s.cwd.replace(HOME, "~")}$`;
const btn = "rounded border border-slate-600 px-4 py-2 hover:border-amber-300 disabled:opacity-40";

function Terminal({ session, onChange }: { session: Session; onChange: (s: Session) => void }) {
  const [input, setInput] = useState("");
  const [at, setAt] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.scrollTo(0, box.current.scrollHeight); }, [session.screen.length]);
  function submit(e: React.FormEvent) {
    e.preventDefault();
    const r = run(session.state, input);
    const clear = input.trim() === "clear";
    onChange({
      state: r.state,
      log: input.trim() ? [...session.log, { cmd: input, ok: r.ok }] : session.log,
      screen: clear ? [] : [...session.screen, { prompt: prompt(session.state), cmd: input, out: r.out, ok: r.ok }],
    });
    setInput(""); setAt(null);
  }
  function recall(step: number) {
    const n = session.log.length;
    const i = Math.max(0, Math.min(n, (at ?? n) + step));
    setAt(i); setInput(session.log[i]?.cmd ?? "");
  }
  function arrows(e: React.KeyboardEvent) {
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    e.preventDefault();
    recall(e.key === "ArrowUp" ? -1 : 1);
  }
  const tool = "flex h-11 min-w-11 touch-manipulation items-center justify-center rounded border border-slate-700 px-3 text-slate-300 hover:text-white active:bg-slate-800";
  const keepFocus = (e: React.MouseEvent) => e.preventDefault(); // يبقي لوحة المفاتيح مفتوحة
  return (
    <div dir="ltr" className="w-full overflow-hidden rounded-lg border border-slate-700 bg-black font-mono text-sm">
      <div className="flex items-center gap-2 border-b border-slate-800 p-2">
        <button type="button" className={tool} aria-label="previous command" onMouseDown={keepFocus} onClick={() => recall(-1)}>↑</button>
        <button type="button" className={tool} aria-label="next command" onMouseDown={keepFocus} onClick={() => recall(1)}>↓</button>
        <button type="button" className={`${tool} ml-auto`} onMouseDown={keepFocus} onClick={() => onChange({ ...session, screen: [] })}>Clear</button>
      </div>
      <div ref={box} className="h-64 overflow-y-auto p-3">
        {session.screen.map((l, i) => (
          <div key={i} className="break-words">
            <p><span className="text-emerald-400">{l.prompt}</span> {l.cmd}</p>
            {l.out && <pre className={`whitespace-pre-wrap break-words ${l.ok ? "text-sky-200" : "text-red-400"}`}>{l.out}</pre>}
          </div>
        ))}
        <form onSubmit={submit} className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-2">
          <label htmlFor="terminal-input" className="break-all text-emerald-400">{prompt(session.state)}</label>
          <input id="terminal-input" aria-label="terminal" enterKeyHint="send" className="min-h-11 w-full shrink-0 border-b border-slate-700 bg-transparent text-base outline-none focus:border-emerald-400 sm:min-h-0 sm:w-auto sm:min-w-60 sm:flex-1 sm:shrink sm:border-0" value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={arrows} autoCapitalize="off" autoCorrect="off" autoComplete="off" spellCheck={false} />
        </form>
      </div>
    </div>
  );
}

export default function Page() {
  const [track, setTrack] = useState<(typeof tracks)[number] | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [i, setI] = useState(0);
  const [checked, setChecked] = useState(false);
  const start = (t: (typeof tracks)[number]) => { setTrack(t); setSessions(t.questions.map(fresh)); setI(0); setChecked(false); };

  if (!track)
    return (
      <main className="mx-auto max-w-xl p-6 text-center">
        <h1 className="mt-16 font-mono text-3xl">Terminal Academy</h1>
        <p className="mb-8 text-amber-300">Learn by Doing</p>
        <div className="flex justify-center gap-4">
          {tracks.map((t) => (
            <button key={t.name} className={btn} disabled={!t.questions.length} onClick={() => start(t)}>
              {t.name}{!t.questions.length && " (قريباً)"}
            </button>
          ))}
        </div>
      </main>
    );

  const results = track.questions.map((q, n) => grade(q, sessions[n].state, sessions[n].log));
  const right = results.filter((r) => r.score === 100).length;
  const q = track.questions[i];
  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4">
      <header className="flex justify-between gap-2">
        <button onClick={() => setTrack(null)}>الرئيسية</button>
        <span dir="ltr">{track.name} · {q.level} · {i + 1}/{track.questions.length}</span>
      </header>
      {checked ? (
        <>
          <h2 className="text-2xl">الدرجة: {Math.round(results.reduce((a, r) => a + r.score, 0) / results.length)}%</h2>
          <p>صحيحة: {right} — خاطئة: {results.length - right}</p>
          {results.map((r, n) => (
            <section key={n} className="rounded border border-slate-700 p-3">
              <p>{r.score === 100 ? "✅" : "❌"} {track.questions[n].text}</p>
              <p className="text-sm text-slate-400">النتيجة {r.parts.result}/50، الأوامر {r.parts.commands}/25، الترتيب {r.parts.order}/25</p>
              <pre dir="ltr" className="overflow-auto text-sm text-sky-200">{sessions[n].log.map((e) => e.cmd).join("\n") || "-"}</pre>
              {r.mistake && <p className="text-amber-300">{r.mistake} تلميح: {track.questions[n].hint}</p>}
            </section>
          ))}
          <button className={btn} onClick={() => start(track)}>إعادة المحاولة</button>
        </>
      ) : (
        <>
          <p className="text-lg">{q.text}</p>
          <Terminal key={i} session={sessions[i]} onChange={(s) => setSessions((all) => all.map((x, n) => (n === i ? s : x)))} />
          <div className="flex flex-wrap gap-2">
            <button className={btn} disabled={i === 0} onClick={() => setI(i - 1)}>السابق</button>
            <button className={btn} disabled={i === track.questions.length - 1} onClick={() => setI(i + 1)}>التالي</button>
            <button className={btn} onClick={() => setChecked(true)}>Check Answers</button>
          </div>
        </>
      )}
    </main>
  );
}
