import type { ReactNode } from 'react';

export function AuthLayout({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <section className="w-full max-w-[440px] rounded-xl bg-white p-6 sm:p-10">
        <h1 className="text-[28px] font-bold leading-tight">{title}</h1>
        {subtitle && <p className="mt-4 text-[15px] leading-5 text-gray-600">{subtitle}</p>}
        {children}
      </section>
    </main>
  );
}

export const authLinkClass = 'text-[15px] font-semibold text-primary hover:underline';
