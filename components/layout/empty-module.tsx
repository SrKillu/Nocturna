import { Sparkles, type LucideIcon } from 'lucide-react';

interface EmptyModuleProps {
  title: string;
  description: string;
  icon?: LucideIcon;
  action?: React.ReactNode;
}

/**
 * Placeholder visible cuando un módulo todavía no tiene datos.
 * Cada módulo puede pasar un icono propio y un CTA opcional para
 * mantener coherencia visual con el resto de la interfaz.
 */
export function EmptyModule({ title, description, icon: Icon = Sparkles, action }: EmptyModuleProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed bg-card px-6 py-16 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <h2 className="mt-4 text-lg font-semibold">{title}</h2>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
