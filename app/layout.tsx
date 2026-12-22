import "./globals.css";
export const metadata = { title: "Terminal Academy", description: "Learn by Doing" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body className="min-h-screen bg-slate-900 text-slate-100">{children}</body>
    </html>
  );
}
