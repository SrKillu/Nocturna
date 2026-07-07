import Link from 'next/link';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Moon, Users, GraduationCap, ClipboardList } from 'lucide-react';

export default function HomePage() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-gradient-to-b from-background via-background to-accent/30">
      {/* Glow decorativo */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-32 left-1/2 h-[480px] w-[820px] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl"
      />

      <header className="container relative flex items-center justify-between py-6">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
            <Moon className="h-5 w-5" />
          </div>
          <span className="text-lg font-semibold tracking-tight">Nocturna</span>
        </div>
        <nav className="flex items-center gap-2">
          <Link href="/login">
            <Button variant="ghost">Iniciar sesión</Button>
          </Link>
          <Link href="/signup">
            <Button>Crear institución</Button>
          </Link>
        </nav>
      </header>

      <section className="container relative py-16 md:py-24">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mx-auto mb-6 inline-flex items-center gap-2 rounded-full border bg-card/80 px-4 py-1.5 text-xs font-medium text-muted-foreground backdrop-blur">
            <span className="h-2 w-2 rounded-full bg-primary" /> Pensado para institutos nocturnos
          </div>
          <h1 className="text-4xl font-bold tracking-tight md:text-6xl">
            La plataforma académica de tu
            <span className="block bg-gradient-to-r from-primary to-fuchsia-500 bg-clip-text text-transparent">
              institución nocturna.
            </span>
          </h1>
          <p className="mt-6 text-lg text-muted-foreground">
            Organizá profesores, estudiantes, cursos y calificaciones desde un solo lugar.
            Simple para empezar, robusto para crecer.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link href="/signup">
              <Button size="lg" className="min-w-48">
                Crear mi institución
              </Button>
            </Link>
            <Link href="/login">
              <Button size="lg" variant="outline" className="min-w-48">
                Ya tengo cuenta
              </Button>
            </Link>
          </div>
        </div>

        <div className="mx-auto mt-20 grid max-w-5xl gap-6 md:grid-cols-3">
          <FeatureCard
            icon={<Users className="h-5 w-5" />}
            title="Tu institución, tu espacio"
            description="Cada centro tiene su propio panel. Los datos de una institución nunca se mezclan con los de otra."
          />
          <FeatureCard
            icon={<GraduationCap className="h-5 w-5" />}
            title="Cada perfil, su vista"
            description="Dirección, profesorado y estudiantado ven exactamente lo que necesitan. Sin distracciones."
          />
          <FeatureCard
            icon={<ClipboardList className="h-5 w-5" />}
            title="Todo en un solo lugar"
            description="Cursos, tareas, entregas y calificaciones se conectan entre sí. Menos hojas de cálculo, más tiempo para enseñar."
          />
        </div>
      </section>

      <footer className="relative border-t">
        <div className="container py-6 text-center text-sm text-muted-foreground">
          © {new Date().getFullYear()} Nocturna · Plataforma académica para institutos nocturnos
        </div>
      </footer>
    </main>
  );
}

function FeatureCard({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <Card className="border-muted/70 bg-card/80 backdrop-blur transition-shadow hover:shadow-md">
      <CardHeader className="pb-2">
        <div className="mb-2 inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
          {icon}
        </div>
        <CardTitle className="text-lg">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <CardDescription className="text-sm leading-relaxed">{description}</CardDescription>
      </CardContent>
    </Card>
  );
}
