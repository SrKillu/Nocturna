import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/env';
import { Moon } from 'lucide-react';
import Link from 'next/link';
import { ThemeToggle } from '@/components/theme-toggle';

/**
 * Shared shell for every public auth page (/login, /signup).
 *
 *  * Centres the card and brings the Nocturna logo into every route.
 *  * Runs on the server: if a valid Supabase session already exists we
 *    bounce to /dashboard so authed users never see the login form.
 *  * Gracefully no-ops when Supabase creds are placeholders (placeholder
 *    mode), so the design still renders during local development.
 */
export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (isSupabaseConfigured()) {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) redirect('/dashboard');
  }

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-background to-accent/30 px-4 py-10">
      {/* Glow decorativo */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 h-[480px] w-[720px] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl"
      />
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <Link
        href="/"
        className="relative mb-8 flex items-center gap-2 text-sm font-semibold text-foreground"
        aria-label="Ir al inicio"
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
          <Moon className="h-4 w-4" aria-hidden />
        </span>
        <span className="text-base tracking-tight">Nocturna</span>
      </Link>
      <div className="relative w-full max-w-lg">{children}</div>
      <p className="relative mt-8 text-center text-xs text-muted-foreground">
        Al continuar aceptás nuestras condiciones de servicio y política de privacidad.
      </p>
    </main>
  );
}
