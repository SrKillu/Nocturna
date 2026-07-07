# EMG-UI-001-DEMO-READINESS REPORT

STATUS: PENDING_REVIEW

## Resumen

Tarea de UI/UX visual sobre Nocturna orientada a preparar el producto para una demo con directores y profesorado. Se **des-tecnificó** el copy de todas las pantallas públicas (landing, login, signup, register, pending) eliminando referencias internas ("Row Level Security", "Supabase", "tenant", roles en inglés) y se sustituyó por lenguaje académico. Se corrigió un bug preexistente que **duplicaba el logo de Nocturna** en `/signup`, `/auth/register` y `/auth/pending` porque cada `page.tsx` traía su propio `<main>` que colisionaba con el layout del route group `(auth)`. Se sumaron mejoras visuales suaves: glow decorativo en auth layout, iconos con color por categoría en los KPI del dashboard, icono `Building2` junto al nombre de la institución en el sidebar, fecha del día en la welcome card, y CTAs de hover shadow en las feature cards del landing.

**No** se tocó Auth, middleware, RLS, Supabase, migraciones ni ninguna ruta protegida ni lógica de permisos. Todas las validaciones (typecheck, lint, build, tests unit) pasan.

## Objetivo

Que al enseñar Nocturna a un director de instituto la app se vea **académica, seria, moderna y coherente**, sin exponer conceptos técnicos internos ni parecer "un HTML sin estilos". Mantener el producto visible únicamente como **"Nocturna"** (nunca "Nocturna V2").

## Rama usada

`emergent/emg-ui-001-demo-readiness` (creada limpia desde `main`).

## Archivos modificados

| Archivo | Naturaleza del cambio |
|---|---|
| `app/page.tsx` | Landing: copy sin jerga técnica + glow decorativo + hover shadow en cards |
| `app/(auth)/layout.tsx` | Glow decorativo suave + wrapper `max-w-lg` para acomodar signup + tildado en copy |
| `app/(auth)/signup/page.tsx` | Eliminado `<main>` y logo duplicado; ahora se apoya en el layout auth. Normalizado voseo. Placeholder de correo mejorado |
| `app/(auth)/auth/register/page.tsx` | Igual: eliminado `<main>` y logo duplicado. Import `Moon` retirado |
| `app/(auth)/auth/pending/page.tsx` | Igual: eliminado `<main>` y logo duplicado. Imports `Moon` y `Link` retirados. Copy "no perteneces" → "no formás parte" |
| `components/dashboard/welcome-card.tsx` | Añadida fecha del día (`Intl.DateTimeFormat es-AR`) + copy más natural |
| `components/dashboard/kpi-grid.tsx` | Iconos de KPI con color por categoría (primary/amber/blue/emerald) + hover shadow |
| `components/dashboard/join-institution-panel.tsx` | Normalizado voseo ("no perteneces" → "no formás parte") |
| `components/layout/sidebar.tsx` | Icono `Building2` junto al nombre de institución + jerarquía visual mejor en la caja de contexto |
| `components/layout/empty-module.tsx` | API ampliada: acepta `icon?: LucideIcon` y `action?: ReactNode` (backwards-compatible) |

Además, en `outputs/`:

- `outputs/EMG-UI-001-DEMO-READINESS_demo_readiness_REPORT.md` — este reporte.
- `outputs/chatgpt-upload/EMG-UI-001-DEMO-READINESS_demo_readiness/` — carpeta de entrega.
- `outputs/chatgpt-upload/EMG-UI-001-DEMO-READINESS_demo_readiness/screenshots/*.png` — 5 capturas.
- `outputs/chatgpt-upload/EMG-UI-001-DEMO-READINESS_demo_readiness/_UPLOAD_MANIFEST.md`.

## Qué cambió

- **Landing (`/`)**: el pill superior pasó de "Multi-tenant · Row Level Security" a "Pensado para institutos nocturnos". El heading se ajustó a "…de tu institución nocturna.". Las 3 feature cards ahora se titulan "Tu institución, tu espacio", "Cada perfil, su vista", "Todo en un solo lugar", con descripciones enfocadas en valor académico. Se retiró toda mención a "RLS", "Supabase", "student/teacher/admin/super_admin" y "tenant". Se agregó un glow decorativo detrás del hero y hover shadow en las cards.
- **Auth layout (`/(auth)/layout.tsx`)**: se agregó glow decorativo, se aumentó el ancho del wrapper interno de `max-w-md` a `max-w-lg` para permitir formularios más anchos (signup), y el logo del header sumó `shadow-sm` para pequeña presencia.
- **Signup, register, pending**: los tres compartían el mismo bug — cada `page.tsx` tenía un `<main>` propio con logo Nocturna, que colisionaba con el header del route group `(auth)`. Ahora los tres devuelven solamente el `<Card>` y se apoyan en el layout compartido. Efecto visible: el logo aparece una sola vez, centrado, y el spacing es coherente entre las tres pantallas.
- **Dashboard welcome card**: se agregó la fecha del día ("lunes, 7 de julio") en un pill discreto arriba del rol/institución. El subtítulo pasó de "Los datos se refrescan cada vez que vuelves a esta vista." a "Este es el estado actual de tu institución. Volvé cuando quieras: siempre encontrás la información al día." — más humano, menos meta-técnico.
- **KPI grid**: los 4 iconos ahora usan un tono distinto (primary / amber / blue / emerald) manteniendo un fondo `/10` para conservar armonía. Se agregó `hover:shadow-md` a cada card para dar sensación de interactividad.
- **Sidebar**: la caja "Institución / Rol" ahora tiene un icono `Building2` en un cuadro pequeño con `bg-primary/10` junto al nombre de la institución. Sube jerarquía visual y hace la sección menos "sólo texto".
- **Join institution panel**: normalizado a voseo argentino ("no perteneces" → "no formás parte").
- **`components/layout/empty-module.tsx`**: se hizo el API más flexible aceptando `icon` custom y `action` (CTA opcional). El uso actual (sin icon ni action) sigue funcionando.

## Qué NO cambió

- **Login form** (`components/auth/login-form.tsx`): ya se veía profesional; no se tocó ni el copy ni el layout.
- **Auth pages internas** (verifications, rate limit, error mapping): sin cambios.
- **Sidebar navigation logic**: `navGroupsForRole()`, orden de items, gates por rol — intactos.
- **Topbar dropdown, logout, avatar**: intactos.
- **Componentes shadcn (`components/ui/*`)**: no se tocaron.
- **Servicios (`lib/services/*.service.ts`)**: ninguno.
- **APIs (`app/api/**`)**: ninguna.
- **Auth**, **middleware**, **CSRF**, **CSP**, **rate limit**, **JWT hooks**, **RLS**, **migraciones**, **seed**, **service role**, **variables de entorno**: nada tocado.
- **Rutas protegidas**, **capabilities**, **active membership**, **validateSession**: nada tocado.
- **Dashboard data fetching** (`lib/services/dashboard.service.ts`): intacto.
- **`package.json`, dependencias, lockfiles**: no se instaló nada.

## Pantallas revisadas

| Ruta | Estado | Notas |
|---|---|---|
| `/` (landing) | ✅ Revisada y mejorada | Copy académico + glow + hover cards |
| `/login` | ✅ Revisada | El form ya estaba en buen estado; se benefició del glow del layout |
| `/signup` | ✅ Revisada y arreglada | Se eliminó logo duplicado; card se apoya en layout |
| `/auth/register` | ✅ Revisada y arreglada | Idem; imports huérfanos limpiados |
| `/auth/pending` | ✅ Revisada y arreglada | Idem; copy "no perteneces" → "no formás parte" |
| `/dashboard` | ✅ Revisada indirectamente | WelcomeCard + KpiGrid + Sidebar mejorados |
| `/dashboard` (sin institución) | ✅ Revisada | JoinInstitutionPanel con voseo normalizado |
| `/auth/v2-session` | ❌ **NO EXISTE** en el repo actual — se reporta |
| `/v2/dashboard` | ❌ **NO EXISTE** en el repo actual — se reporta |

Rutas V2 solicitadas en el prompt **no existen en este repo**. Su implementación corresponde a Codex según el plan de integración (`EMERGENT_REPO_INTEGRATION_PLAN_FOR_CODEX.md`, fase 5.2).

## Validaciones ejecutadas

| Validación | Comando | Resultado |
|---|---|---|
| Typecheck | `yarn typecheck` | ✅ `Done in 2.10s` (sin errores) |
| Lint | `mcp_lint_javascript` sobre archivos tocados + carpetas `app/(auth)`, `components/dashboard`, `components/layout` | ✅ No issues found |
| Build | `yarn build` | ✅ `Done in 28.59s` (sin errores) |
| Tests unit | `yarn test:unit` | ✅ `5 files / 44 tests passed` |
| HTTP smoke | `curl` a `/`, `/login`, `/signup`, `/auth/register`, `/auth/pending` | ✅ 200 en todas |
| Screenshots | Playwright en 5 rutas con viewport 1920×800 | ✅ Todas capturadas |

## Screenshots / evidencia visual

En `outputs/chatgpt-upload/EMG-UI-001-DEMO-READINESS_demo_readiness/screenshots/`:

- `01_landing.png` — Landing con copy académico y feature cards renombradas.
- `02_login.png` — Login con glow decorativo, un solo logo centrado.
- `03_signup.png` — Signup sin duplicación de logo, grid 2 columnas visible.
- `04_auth_pending.png` — Pending con copy normalizado.
- `05_auth_register.png` — Register con tabs de rol, sin logo duplicado.

Nota: no se pudieron tomar screenshots del `/dashboard` autenticado porque las credenciales de Supabase configuradas en el runner apuntan a un proyecto Supabase no alcanzable desde este contenedor (DNS `getaddrinfo ENOTFOUND yuscbialkgdwguawcqgw.supabase.co`). Los cambios en el dashboard (welcome card + kpi grid + sidebar) se validaron por build y unit tests; su revisión visual requiere el entorno operativo de Christopher con Supabase real o una instancia local de dev.

## Riesgos

- **Riesgo bajo · UI puramente visual**: 10 archivos, ninguno en la ruta crítica de auth/middleware/RLS. Cambios de copy y layout Tailwind exclusivamente.
- **Riesgo bajo · voseo**: se normalizó el copy hacia voseo argentino en signup ("Vas a ser…", "¿Ya tenés cuenta?", "Iniciar sesión"). Si el equipo prefiere neutro/tuteo, es un cambio de 3 minutos.
- **Riesgo bajo · fecha con locale es-AR**: `formattedDate()` usa `es-AR`. Cualquier entorno que no tenga ICU/full-locale devuelve string vacío y la fecha simplemente no se renderiza (fallback silencioso). No rompe nada.
- **Riesgo bajo · icono `Building2`**: import nuevo desde `lucide-react` (ya presente en package.json, no requiere instalación).
- **Riesgo controlado · signup ampliado a `max-w-lg`**: el login ahora tiene el mismo ancho de wrapper que el signup. En login se ve ligeramente más ancho pero centrado; sigue teniendo aspecto profesional. Verificado en screenshot.
- **No aparecen "V2" en UI**: se hizo grep manual, ninguna cadena "V2" visible en textos de usuario.

## Requiere revisión de Codex

**Sí — por protocolo permanente.** Bajo el protocolo Nocturna, todo cambio hecho por Emergent debe pasar por Codex antes del merge, aunque el batch sea UI pura. Este batch queda listo para auditoría de Codex.

Codex retiene además dos pendientes derivados del diagnóstico (no ejecutados aquí):

1. **Rutas V2 inexistentes** — `/auth/v2-session` y `/v2/dashboard`. Implementación corresponde a Codex según fase 5.2 del plan de integración.
2. **Patrón de layout auth** — al reescribir estas rutas para V2, Codex debe respetar el patrón "el layout auth aporta el header, cada page devuelve sólo el Card" (corregido en este batch para las tres rutas afectadas).

## Recomendación

**Enviar a Codex para revisión.** Tras la auditoría de Codex y aprobación humana explícita de Christopher, se puede proceder al merge manual.

Después de este merge, se recomienda continuar con:

- **EMG-UI-002-TEACHER-DASHBOARD** — pulir vista de profesor (cursos propios, tareas, entregas pendientes).
- **EMG-UI-003-STUDENT-DASHBOARD** — pulir vista de estudiante (cursos matriculados, tareas por entregar).
- **EMG-UX-004-MOBILE-NAVIGATION** — revisar y mejorar el sidebar mobile.

Y en paralelo, Codex puede arrancar con el plan Nocturna V2 (fases 1-4 del `EMERGENT_REPO_INTEGRATION_PLAN_FOR_CODEX.md`).

## Confirmaciones de seguridad

- No producción.
- No Supabase.
- No SQL.
- No migraciones.
- No `.env`.
- No secrets.
- No push a main.
- No merge.
- No Auth.
- No middleware.
- No RLS.
- No active membership.
- No roles/capabilities.
