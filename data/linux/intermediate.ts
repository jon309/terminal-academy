import type { Question } from "../../lib/grade";
import { HOME } from "../../lib/linux";

export const intermediate: Question[] = [
  {
    level: "Intermediate",
    text: "أنت في Home. أنشئ مجلد project، ادخل إليه، أنشئ مجلد backup ثم ملف notes.txt.",
    steps: [/^mkdir (\.\/)?project\/?$/, /^cd (\.\/|~\/)?project\/?$/, /^mkdir (\.\/)?backup\/?$/, /^touch (\.\/)?notes\.txt$/],
    goal: (s) => !!s.fs[`${HOME}/project/backup`]?.dir && !!s.fs[`${HOME}/project/notes.txt`],
    hint: "أنشئ المجلد، ثم انتقل إليه قبل إنشاء محتوياته.",
  },
  {
    level: "Intermediate",
    text: "أنت في مكان ما داخل النظام. تأكد من موقعك، ابحث عن مجلد project، ادخل إليه واعرض محتوياته.",
    files: { project: null, "project/app.py": "print(1)" },
    start: "/home",
    steps: [/^pwd$/, /^(ls|find)\b/, /^cd (\.\/|~\/)?project\/?$/, /^ls\b/],
    goal: (s) => s.cwd === `${HOME}/project`,
    hint: "استكشف أولاً: أين أنت؟ وماذا يوجد حولك؟ ثم انتقل وتحقق.",
  },
  {
    level: "Advanced",
    text: "أنت تعمل على مشروع Odoo. تحقق من خدمة PostgreSQL، وإذا كانت متوقفة فشغّلها، ثم تأكد من حالتها.",
    services: { postgresql: false },
    steps: [/^(sudo )?systemctl status postgresql(\.service)?$/, /^sudo systemctl start postgresql(\.service)?$/, /^(sudo )?systemctl status postgresql(\.service)?$/],
    goal: (s) => s.services.postgresql,
    hint: "افحص قبل أن تغيّر، وتذكر أن تشغيل الخدمات يحتاج صلاحيات، ثم تحقق بعد التغيير.",
  },
  {
    level: "Advanced",
    text: "السكربت deploy.sh لا يمكن تنفيذه. افحص صلاحياته، أصلحها (755)، ثم تأكد.",
    files: { "deploy.sh": "echo deploy" },
    steps: [/^ls -\w*l/, /^chmod (755|\+x) (\.\/)?deploy\.sh$/, /^ls -\w*l/],
    goal: (s) => s.fs[`${HOME}/deploy.sh`]?.mode === "755",
    hint: "اعرض الصلاحيات قبل التعديل وبعده.",
  },
];
