# Terminal Academy – Linux & Git Practice
محاكي طرفية داخل المتصفح يقيّم النتيجة وتسلسل الأوامر. لا Backend ولا AI.

## التشغيل
    npm install
    npm run dev

## البنية
- `app/` الواجهة
- `lib/linux.ts` محرك المحاكاة
- `lib/grade.ts` التقييم (النتيجة 50، الأوامر 25، الترتيب 25)
- `data/` بنك الأسئلة

## إضافة سؤال
أضف عنصراً في `data/linux/*.ts`: `text`, `steps` (Regex بالترتيب)، `goal` (اختياري)، `hint`، و`files`/`services`/`start`.

## النشر
في Vercel اختر Import لهذا المستودع.
