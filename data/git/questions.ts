import { ancestors, filesOf, merged, type GitQuestion, type GitState, type Repo, type Setup } from "../../lib/git";

type Level = GitQuestion["level"];
const q = (level: Level, text: string, git: Setup, steps: RegExp[], hint: string, goal?: (r: Repo) => boolean): GitQuestion =>
  ({ level, text, git, steps, hint, goal: goal && ((s) => goal((s as GitState).git)) });
const last = (r: Repo, b = r.head) => r.commits[r.branches[b]];
const good = (m = "") => /^(Add|Fix|Update|Remove|Refactor) \S/.test(m) && m.split("\n")[0].length <= 50;
const ADD = /^git add /, COMMIT = /^git commit /, STATUS = /^git status$/;
const to = (b: string) => new RegExp(`^git (switch|checkout) ${b}$`);

export const gitQuestions: GitQuestion[] = [
  q("Beginner", "اعرض إصدار Git.", {}, [/^git --version$/], "خيار طويل يبدأ بشرطتين."),
  q("Beginner", "ابدأ مستودع Git جديداً في هذا المجلد.", { noInit: true }, [/^git init$/], "أمر التهيئة (initialize).", (r) => r.init),
  q("Beginner", "تحقق من حالة المستودع.", { changes: { "a.txt": "x" } }, [STATUS], "تريد معرفة status."),
  q("Beginner", "أضف الملف login.py وحده إلى Staging Area.", { changes: { "login.py": "x", "debug.log": "y" } }, [/^git add (\.\/)?login\.py$/], "حدد اسم الملف ولا تضف الكل.", (r) => !!r.index["login.py"] && !r.index["debug.log"]),
  q("Beginner", "عدّلنا README.md (ملف متعقب). احفظه في Commit بأمر واحد يضيف ويحفظ.", { changes: { "README.md": "new" } }, [/^git commit -am /], "يوجد خيار يدمج add مع commit للملفات المتعقبة.", (r) => last(r).files["README.md"] === "new"),
  q("Intermediate", "افحص الحالة، أضف login.py فقط، ثم احفظه برسالة مناسبة تبدأ بفعل (Add, Fix...).", { changes: { "login.py": "x", "debug.log": "y" } }, [STATUS, ADD, COMMIT], "افحص أولاً، وضمّن الملفات المرتبطة فقط، واكتب عنواناً قصيراً بفعل.", (r) => good(last(r).msg) && !!last(r).files["login.py"] && !last(r).files["debug.log"]),
  q("Intermediate", "أصلحت خطأ التحقق في login.py (Issue #12). اكتب Commit بعنوان وBody ومرجع للـ Issue.", { changes: { "login.py": "fix" } }, [ADD, COMMIT], "يمكن تكرار -m: العنوان، ثم التفاصيل مع رقم Issue.", (r) => { const [title, ...body] = last(r).msg.split("\n\n"); return good(title) && title.startsWith("Fix") && body.join(" ").includes("#12"); }),
  q("Advanced", "Gitflow: أنشئ فرع develop انطلاقاً من main.", {}, [/^git (switch -c|checkout -b|branch) develop( main)?$/], "تأكد أنك على الفرع الأساسي الصحيح.", (r) => r.branches.develop === r.branches.main),
  q("Advanced", "أنشئ feature/report من develop، أنشئ الملف report.py واحفظه، ثم ارفع الفرع.", { develop: true }, [to("develop"), /^git (switch -c|checkout -b) feature\/report$/, /^(touch|echo) /, ADD, COMMIT, /^git push( -u)? origin feature\/report$/], "تحقق من الفرع الذي تقف عليه قبل التفرع، وارفع الفرع باسمه.", (r) => !!r.remote["feature/report"] && "report.py" in filesOf(r, "feature/report") && !!filesOf(r, "feature/report")["app.py"]),
  q("Advanced", "اكتمل feature/search. ادمجه في develop ثم احذف فرعه.", { develop: true, feature: "feature/search" }, [to("develop"), /^git merge( --no-ff)? feature\/search$/, /^git branch -[dD] feature\/search$/], "انتقل إلى الفرع المستقبِل قبل الدمج.", (r) => !r.branches["feature/search"] && !!filesOf(r, "develop")["search.py"] && !filesOf(r, "main")["search.py"]),
  q("Advanced", "أنشئ release/1.0 من develop، ثم ادمجه في main، ضع Tag باسم v1.0، ثم ادمجه في develop.", { develop: true }, [to("develop"), /^git (switch -c|checkout -b) release\/1\.0$/, to("main"), /^git merge( --no-ff)? release\/1\.0$/, /^git tag v1\.0$/, to("develop"), /^git merge( --no-ff)? release\/1\.0$/], "الإصدار المعتمد يذهب إلى Production ثم يعود إلى التطوير.", (r) => merged(r, "release/1.0", "main") && merged(r, "release/1.0", "develop") && !!r.tags["v1.0"]),
  q("Advanced", "خطأ عاجل في Production: أنشئ hotfix/crash، أنشئ fix.py واحفظه، ادمجه في main ثم أرجع الإصلاح إلى develop.", { develop: true, head: "develop" }, [to("main"), /^git (switch -c|checkout -b) hotfix\/crash$/, ADD, COMMIT, to("main"), /^git merge( --no-ff)? hotfix\/crash$/, to("develop"), /^git merge( --no-ff)? (hotfix\/crash|main)$/], "الـ hotfix ينطلق من فرع Production وليس من فرع التطوير.", (r) => { const id = r.branches["hotfix/crash"]; return "fix.py" in filesOf(r, "main") && "fix.py" in filesOf(r, "develop") && !filesOf(r, "main")["app.py"] && (!id || ancestors(r, r.branches.main).includes(id)); }),
];
