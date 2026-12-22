import type { Question } from "../../lib/grade";
import { HOME } from "../../lib/linux";

const level = "Beginner" as const;
export const beginner: Question[] = [
  { level, text: "ما الأمر الذي يعرض المجلد الحالي؟ نفّذه.", steps: [/^pwd$/], hint: "الأمر اختصار لعبارة print working directory." },
  { level, text: "اعرض الملفات الموجودة في المجلد.", files: { "a.txt": "" }, steps: [/^ls( |$)/], hint: "تحتاج أمر السرد (list)." },
  { level, text: "اعرض جميع الملفات، بما فيها المخفية، مع التفاصيل.", files: { ".env": "" }, steps: [/^ls (-\w*l\w*a\w*|-\w*a\w*l\w*|-l -a|-a -l)$/], hint: "تحتاج خيارين: التفاصيل والملفات المخفية." },
  { level, text: "أنت داخل مجلد docs. انتقل إلى مجلد Home.", files: { docs: null }, start: `${HOME}/docs`, steps: [/^cd( ~\/?| \.\.| \/home\/user)?$/], goal: (s) => s.cwd === HOME, hint: "يوجد رمز مختصر يمثل Home." },
  { level, text: "أنشئ مجلداً باسم test.", steps: [/^mkdir /], goal: (s) => !!s.fs[`${HOME}/test`]?.dir, hint: "الأمر اختصار لـ make directory. تحقق من الاسم." },
  { level, text: "أنشئ ملفاً فارغاً باسم notes.txt.", steps: [/^(touch|echo)\b/], goal: (s) => s.fs[`${HOME}/notes.txt`]?.dir === false, hint: "يوجد أمر يلمس الملف فينشئه." },
];
