# EMERGENT · Auditoría de adaptación del repo actual → Nocturna V2

> **Modo:** solo lectura. NO se modificó código, dependencias, base de datos, migraciones ni entorno.
> **Objetivo:** determinar qué del repo Emergent (`/app`) puede sostener el paradigma V2 (multi-institución, active membership, capabilities) y qué debe rediseñarse.

---

## 1. Resumen ejecutivo

El repo actual (`/app`) es una MVP de Nocturna V1 sólida, con auth endurecido, RLS multitenant y un conjunto amplio de módulos académicos (cursos, tareas, entregas, calificaciones, invitaciones QR, trabajos cotidianos, chat, materiales). Su **modelo de identidad es single-tenant y single-role por usuario**: cada perfil (`public.profiles`) lleva `role` (enum) e `institution_id` (uuid) directamente, y el JWT emitido por el Custom Access Token Hook mira ese perfil para propagar esos dos claims a todas las políticas RLS.

Ese diseño **es incompatible con el paradigma V2 tal como fue descrito**, porque V2 exige:

- Un mismo `profile` con **N memberships** (una por institución) y **rol por membership**.
- Un contexto de sesión con **membership activa** (elegida por el usuario o auto-elegida si hay una sola).
- **Capabilities derivadas del rol activo**, no comparaciones directas contra `role === 'admin'`.
- Nuevas tablas académicas (`academic_terms`, `sections`, `section_staff`, `students`, `guardian_links`) que hoy no existen.

La buena noticia: **la arquitectura periférica es altamente reutilizable** (middleware, CSRF/CSP, rate limit, storage, capa de servicios, UI/shell). Lo que hay que rediseñar está muy concentrado en 5 puntos:

1. Esquema `profiles` + creación de `institution_memberships` + `roles` + `role_capabilities`.
2. `auth.institution_id()` / `auth.user_role()` → `auth.active_membership_id()` / `auth.active_institution_id()` / `auth.has_capability(text)`.
3. Custom Access Token Hook (0006 / 0008) → inyectar `active_membership_id` + `active_institution_id` + `active_role` + set opcional de `capabilities`.
4. `validateSession()` / `validateSessionLoose()` → `validateActiveMembership()`.
5. Todas las RLS que citan `auth.institution_id()` (todas las tablas tenant-scoped) → reescribir contra el helper V2.

Aparte hay que insertar un **paso de selección de membership** después del login y **derivar la UI (navegación, guards)** de capabilities en vez de del rol global.

**Recomendación final:** no se recomienda evolucionar el repo actual "in-place" contra la DB real. Se recomienda extraer las piezas reutilizables (ver `EMERGENT_REPO_REUSE_CANDIDATES.md`) e integrarlas en una base V2 nueva, siguiendo el plan por fases descrito en `EMERGENT_REPO_INTEGRATION_PLAN_FOR_CODEX.md`.

---

## 2. Qué entendí del repo

Es una app **Next.js 14 App Router** con Supabase como backend único (auth + Postgres + storage). No hay servidores propios ni orquestación paralela; toda la lógica corre en Route Handlers (`app/api/**`), Server Components (`app/(dashboard)/**`, `app/(auth)/**`) y funciones del schema `public` en Postgres. Está tipada estrictamente en TypeScript y usa `zod` para validación.

Filosofía técnica identificada:

- **JWT como fuente de verdad de tenant/rol**, con doble verificación DB en middleware (`session_version` en JWT vs DB) — pattern de invalidación de sesión maduro.
- **RLS "forzada"** (`force row level security`) en cada tabla tenant-scoped; el server nunca confía en payloads del cliente para `institution_id`.
- **Service role client** aislado en `lib/supabase/service.ts`, sólo usado desde código server-only para operaciones que legítimamente deben saltar RLS (bootstrap de institución, lookup de invite pre-auth, sincronización de `app_metadata`).
- Un archivo `middleware.ts` root que delega a `lib/supabase/middleware.ts` donde vive la lógica real: CSP + nonce, CSRF, gating de rutas protegidas, redirects.
- Servicios en `lib/services/*.service.ts` — 4 128 líneas — son la capa canónica de acceso a datos; los route handlers son thin y delegan.

---

## 3. Stack detectado

| Capa | Tecnología | Notas |
|---|---|---|
| Runtime | Node 20 + Next.js 14.2.3 | App Router, RSC, `runtime = 'nodejs'` en routes sensibles |
| Lenguaje | TypeScript 5.4 (strict) | `tsconfig` estricto, tipos DB manuales en `lib/types/database.ts` |
| UI | Tailwind 3.4 + shadcn/ui (30+ primitives Radix) | `lucide-react` para iconos, `next-themes` para dark mode |
| Data client | `@supabase/ssr` 0.5, `@supabase/supabase-js` 2.45 | 3 clientes: cliente browser, cliente server SSR, service role |
| Validación | `zod` 3.25 | Schemas en `lib/validations/*` |
| Fetch client | `swr` 2.4 | Ya instalado; uso mínimo, la mayor parte del data-fetching es server-side |
| Test | `vitest` 2.1 | `tests/unit`, `tests/e2e`; scripts smoke en `scripts/smoke-*.ts` |
| Storage | Supabase Storage | Buckets hardenizados en `0007_storage.sql` / `0010_storage_hardening.sql` |
| Seguridad | CSRF (double-submit), CSP con nonce, rate limit en memoria, audit log | `lib/security/*`, `lib/rate-limit.ts` |

Dependencias que aparecerán en V2 y ya están: `qrcode` (QRs de invitación), `sonner` (toasts), `recharts` (métricas de dashboard).

---

## 4. Estructura de carpetas

```
/app
├── app/
│   ├── (auth)/                  ← Rutas públicas: /login, /signup, /auth/register, /auth/pending
│   ├── (dashboard)/             ← Todas las rutas autenticadas (shell compartido con sidebar)
│   │   ├── dashboard/           ← Home + onboarding cuando institution_id es null
│   │   ├── admin/               ← Panel admin (solo admin/super_admin)
│   │   ├── courses/             ← Listado y detalle de cursos, incl. tabs
│   │   ├── tasks/               ← Tareas
│   │   ├── submissions/         ← Entregas
│   │   ├── grades/              ← Calificaciones
│   │   ├── teachers/            ← Directorio de profesores (staff-only)
│   │   ├── materials/           ← Materiales
│   │   ├── chat/                ← Chat con polling
│   │   ├── invites/, invite/    ← QRs (staff genera, cualquiera consume)
│   ├── api/                     ← Route Handlers organizados por recurso
│   ├── auth/callback/           ← OAuth callback Supabase
│   ├── layout.tsx / page.tsx
│   └── globals.css
├── components/
│   ├── ui/                      ← shadcn primitives (30+)
│   ├── layout/                  ← AppShell + Sidebar + Topbar
│   ├── dashboard/, courses/, tasks/, submissions/, grades/, materials/, chat/, invites/, admin/, auth/, teachers/
│   └── skeletons/
├── lib/
│   ├── auth/                    ← session.ts, jwt-claims.ts, error-map.ts
│   ├── supabase/                ← client/server/service/env/middleware
│   ├── security/                ← csrf, csp, sanitize, next-param, file-magic
│   ├── rbac/                    ← nav.ts, labels.ts (frontend RBAC)
│   ├── services/                ← 16 servicios (capa de acceso a datos)
│   ├── validations/             ← zod schemas
│   ├── invites/                 ← tipos y helpers puros
│   ├── hooks/                   ← client hooks
│   ├── api/                     ← utilidades para Route Handlers
│   ├── rate-limit.ts, errors.ts, types/, utils/
├── supabase/migrations/         ← 14 archivos SQL numerados
├── scripts/                     ← seed + smoke tests (tsx)
├── tests/                       ← vitest unit + e2e
├── middleware.ts                ← thin, delega a lib/supabase/middleware.ts
├── package.json, tsconfig.json, tailwind.config.js, next.config.js
└── memory/, test_reports/, test_result.md
```

**Observaciones estructurales:**

- La separación **UI ↔ servicios ↔ Supabase** es clara. Los route handlers no consultan Postgres directamente; siempre pasan por un servicio.
- No hay lógica de negocio en componentes; los `page.tsx` cargan datos vía servicios y pasan props.
- La modularidad por recurso permite extraer módulos completos (por ejemplo, todo el sistema de invites) sin arrastrar el resto.

---

## 5. Auth actual (V1)

Flujo:

1. **Signup admin** (`/api/auth/signup`) → crea `institutions` + `auth.users` con `app_metadata.{user_role, institution_id, full_name}` + `profiles` (via trigger `handle_new_user` + upsert de rescate en el servicio).
2. **Signup público** (`/api/auth/register`) → puede consumir un token de invite (teacher o student) en el mismo request: resuelve `institution_id` y `role` del token, crea `auth.users`, crea `profiles`, marca invite como `used`, crea `enrollment` si es student.
3. **Login** (`/login`) → cliente Supabase browser `signInWithPassword` → cookies SSR se estampan.
4. **JWT emission** → Custom Access Token Hook (`public.custom_access_token_hook`, migraciones 0006 y 0008) lee `public.profiles` del user y **espeja** en el token:
   - `app_metadata.user_role`
   - `app_metadata.institution_id` (**sólo si `is_active=true`**)
   - `app_metadata.is_active`
   - `app_metadata.session_version`
   - Y los mismos en top-level (para clientes que leen crudo).
5. **Middleware** valida en cada request:
   - Decodifica el access_token real (no `user.app_metadata`) vía `readCurrentJwtClaims()`.
   - Primera capa: claims deben tener `user_role` y (para la mayoría de rutas) `institution_id`.
   - Segunda capa: lookup `public.profiles` (con service role cuando `institution_id` es nulo → onboarding) y compara `role`, `is_active`, `institution_id`, `session_version` contra la DB. Cualquier drift → redirect o 401.
6. **`validateSession()`** (route handlers y páginas estrictas) repite las mismas comprobaciones en el handler.
7. **`validateSessionLoose()`** (solo dashboard, `/invite*`, `/api/invites/consume`, `/api/invites/lookup`) permite `institution_id` nulo para onboarding.

Endurecimientos ya presentes:

- `session_version` como contador monótono para invalidar todos los JWT de un usuario cambiando un solo campo (`public.bump_session_version(uuid)`).
- El hook no emite `institution_id` cuando el user está inactivo — el usuario logueado inactivo tiene un JWT "degradado" que sólo puede ver páginas de error.
- CSRF double-submit con lista de rutas exentas (públicas: `/api/health`, `/api/auth/signup`, `/api/auth/register`, `/api/auth/logout`).

**Puntos frágiles de este diseño frente a V2:**

- El token **sólo puede llevar UNA `institution_id`**. Con memberships múltiples habrá que introducir un `active_membership_id` que el hook consulte, o dejar la elección a un endpoint post-login que setee una cookie/tabla `active_membership`.
- `handle_new_user()` presume que `raw_app_meta_data.institution_id` es el tenant definitivo del user; en V2 el user puede no tener institución al crearse (la membership es un evento posterior).
- La lógica de `institution_id nullable` está sostenida con parches (`validateSessionLoose`, service-role fallback) que dejarían de tener sentido si la fuente de verdad se mueve fuera de `profiles`.

---

## 6. DB / RLS actual

### 6.1 Tablas y helpers (migraciones 0001-0022)

- `public.institutions(id, name, slug)` — tabla raíz de tenant.
- `public.profiles(id → auth.users, institution_id, role user_role, email, full_name, is_active, session_version)` — 1:1 con `auth.users`, **institution_id no nullable en el esquema original** (`default auth.institution_id()`), luego se relajó implícitamente vía `handle_new_user()`. La migración 0002 aún lo declara `not null`, pero en producción se permite `null` a través del trigger para users pre-onboarding.
- Tablas académicas V1: `courses`, `enrollments`, `tasks`, `submissions`, `grades`, `audit_log`.
- Extensiones: `teacher_invites`, `student_invites` (0020), `daily_work`, `daily_work_submissions` (0022), `tasks_attachments` (0016), buckets storage (0007/0010).

Enums:

- `public.user_role` = `('student', 'teacher', 'admin', 'super_admin')`. **No hay `guardian`, `assistant`, `support`, `owner`.**
- `public.submission_status` = `('submitted', 'graded', 'late', 'returned')`.

Helpers Postgres (schema `auth`, `security definer`):

- `auth.institution_id()` — lee `app_metadata.institution_id` (con fallback a top-level) del JWT y lo castea a uuid. **Este es el helper omnipresente en RLS.**
- `auth.user_role()` — idem con `user_role`, default `'student'`.
- `auth.is_super_admin()` — boolean.
- `auth.session_version()`, `auth.is_active()` — introducidos en 0008.

### 6.2 Políticas RLS

Cada tabla tenant-scoped sigue el mismo patrón:

```sql
using ( institution_id = auth.institution_id() )
with check ( institution_id = auth.institution_id() and <role/actor checks> )
```

Excepciones/complejidades:

- `institutions`: `super_admin` bypass + admin del propio tenant puede update.
- `enrollments`: insert permitido a students para sí mismos + admins.
- `submissions`: student sólo lee la suya; teacher lee las del curso que enseña; admin lee todas del tenant.
- `grades`: student lee la suya; teacher/admin lee todas del tenant.
- `audit_log`: sin UPDATE/DELETE — inmutable a nivel fila.
- `teacher_invites` / `student_invites`: **usan claims inline** (`current_setting('request.jwt.claims', true)::json`) para no depender de `auth.user_role()` en caso de que la función drifte.
- `daily_work` / `daily_work_submissions`: idem, claims inline.

### 6.3 Estado real de la DB (según handoff)

- `auth.institution_id()` en producción está devolviendo `null` para students (bug conocido, SQL fix redactado pero no ejecutado por el usuario). Esto rompe todo lo tenant-scoped para ese rol.
- `teacher_invites` en la DB real (opuesto al SQL del repo) no tiene todas las columnas — el usuario aún no aplicó el `ALTER TABLE` correspondiente.

Este drift **evidencia una fragilidad estructural**: cambios de helpers `auth.*` afectan a decenas de policies y el usuario históricamente ha tenido dificultad para mantener la DB alineada.

---

## 7. Tenancy actual

- **Un usuario ↔ una institución.**
- La institución se propaga por dos caminos:
  - **JWT**: `app_metadata.institution_id` (top-level espejo). Consumido en RLS vía `auth.institution_id()`.
  - **DB**: `public.profiles.institution_id`. Consumido en middleware / `validateSession` para revalidar.
- El "cambio de institución" no existe. Si un user quisiera pasar a otro tenant, el service role tendría que:
  1. Actualizar `profiles.institution_id`.
  2. Actualizar `auth.users.app_metadata.institution_id`.
  3. Bump `session_version` para invalidar el JWT actual.
- El caso "sin tenant" (usuario recién registrado sin invite) sí está manejado, pero como excepción: `institution_id = null` + `validateSessionLoose` + `JoinInstitutionPanel` en dashboard + endpoints `TENANT_OPTIONAL_*` en middleware.
- Todas las tablas tenant-scoped tienen `institution_id uuid NOT NULL default auth.institution_id()` — la default expresa la asunción "el user solo tiene una institución".

---

## 8. Roles actuales

Definidos en el enum `public.user_role`:

- `student` — default; ve cursos matriculados, entrega, ve calificaciones propias.
- `teacher` — crea tareas, califica, invita estudiantes a sus cursos.
- `admin` — CRUD de todo dentro del tenant, invita profesores, gestiona users.
- `super_admin` — cross-tenant (sólo en `institutions` SELECT y `audit_log` SELECT).

**Uso del rol en el código (muestreo grep):**

- **~61 usos de `ctx.role` / `profile.role`** en `lib/services/*.ts` — mayoritariamente ramas del tipo:
  ```ts
  if (ctx.role === 'student') { … }
  else if (ctx.role === 'teacher') { … }
  else { /* admin path */ }
  ```
- **RLS**: cada tabla académica embebe listas de roles literales (`in ('admin', 'super_admin')`, `= 'teacher'`, etc.).
- **UI**: `lib/rbac/nav.ts` filtra items por `roles?: UserRole[]`, `lib/rbac/labels.ts` da el label humano.
- **Handlers**: casi todos usan `ctx.role` para gate antes de delegar al servicio (defensa en profundidad además de RLS).

No hay tabla `roles` ni `role_capabilities`. **El rol es un enum plano de 4 valores, y el permiso es literalmente `if (role === X)`**.

---

## 9. Gaps contra Nocturna V2

### 9.1 Modelo de identidad

| V2 pide | V1 tiene | Gap |
|---|---|---|
| `profiles(auth_user_id, full_name, email, avatar_url)` sin rol/institución | `profiles(id, institution_id, role, email, full_name, is_active, session_version)` | `role` y `institution_id` deben salir de `profiles`. |
| `institution_memberships(institution_id, profile_id, role_id, status)` | No existe. | Crear tabla + índices + RLS. |
| `roles(id, key, name, description)` catálogo | Enum `user_role` con 4 valores. | Migrar enum a tabla. |
| `role_capabilities(role_id, capability_key)` | No existe. | Crear tabla + seed inicial + helper `auth.has_capability(text)`. |
| `active_membership_id` en sesión (cookie o tabla `membership_session_selections`) | `institution_id` en JWT (implícito, único). | Reescribir hook + capa de sesión. |
| Estados de membership: `active/pending/suspended/revoked` | `profiles.is_active` boolean único. | Ampliar; `is_active` de perfil sigue siendo útil como "cuenta viva" pero es distinto a "membership activa". |

### 9.2 Modelo académico

V2 espera: `academic_terms`, `courses`, `sections`, `section_staff`, `students`, `guardian_links`, `enrollments`.

Estado actual:

- `courses` ✅ existe (aunque falta `code`, `status`, y `institution_id` sigue single-tenant).
- `enrollments` ✅ existe (falta `status`).
- `academic_terms`, `sections`, `section_staff`, `students` (formal), `guardian_links` — **no existen**. Un student hoy es simplemente un `profile.role='student'` matriculado a un `course` directamente, sin nivel de sección ni de período académico.

### 9.3 Roles esperados

V2: `owner`, `admin`, `teacher`, `assistant`, `student`, `guardian`, `support`.
V1: `student`, `teacher`, `admin`, `super_admin`.

**No hay** `owner` (aunque `admin` cumple parcialmente en el bootstrap), `assistant`, `guardian`, `support`. `super_admin` no está previsto en V2 (o correspondería a `support`).

### 9.4 Capabilities

V1 no tiene capabilities. Toda la autorización se hace con literales de rol. V2 exige:

```
courses.read, courses.write, students.read, students.write, sections.manage,
attendance.write, grades.write, reports.export, users.manage, institution.manage
```

Cambiar `if (role === 'admin')` por `if (hasCapability(ctx, 'users.manage'))` es un refactor **transversal** en:

- ~16 servicios (`lib/services/*.service.ts`).
- Todas las policies RLS (14 archivos SQL).
- Middleware (`isAdminApi` check).
- Navegación (`lib/rbac/nav.ts`).

### 9.5 Multi-institución simultánea

V1 no soporta que un mismo user (auth.users id) tenga distinta pertenencia a dos tenants. En la DB estaría permitido en teoría duplicar filas, pero `profiles.id PRIMARY KEY` referencia `auth.users(id)` y sólo hay una fila. En V2 el mismo `profile_id` aparece en N `institution_memberships`.

### 9.6 Flujo de sesión y selector de membership

V1 no tiene:

- Selector de institución tras el login.
- Endpoint `POST /api/session/active-membership`.
- Cookie `active_membership_id` (segura, httpOnly).
- Tabla `membership_session_selections` (persistencia opcional del último activo).

Todo esto es completamente nuevo.

### 9.7 RLS

Toda la RLS actual dice `institution_id = auth.institution_id()`. En V2:

```sql
institution_id in (
  select im.institution_id
    from public.institution_memberships im
   where im.profile_id = auth.uid()
     and im.status = 'active'
     and im.id = auth.active_membership_id()
)
```

o bien:

```sql
institution_id = auth.active_institution_id()
```

según la política deseada (permitir al user leer todos sus tenants a la vez vs. limitar a la membership activa). Para no romper aislamiento, la recomendación es **limitar a la membership activa**.

### 9.8 UI / navegación

- Navegación por rol (`lib/rbac/nav.ts`) debe migrarse a capabilities.
- Componentes que muestran `role` (Sidebar, WelcomeCard, Topbar) deben mostrar rol **de la membership activa** y ofrecer switcher.
- Onboarding sin membership (`JoinInstitutionPanel`) sigue siendo válido pero debe crear una `institution_memberships` en estado `pending` en lugar de tocar `profiles.institution_id`.

### 9.9 Data seeding y usuarios de prueba

V2 pide:

- `admin.v2@nocturna.test`, `teacher.v2@nocturna.test`, `student.v2@nocturna.test`, `student.suspended.v2@nocturna.test`, `nomembership.v2@nocturna.test`, `multi.v2@nocturna.test`.

El seed actual (`scripts/seed.ts`) crea 1 institución + 3 users (admin/teacher/student) sin variantes. Debe reescribirse.

---

## 10. Riesgos de una adaptación in-place

1. **Reescritura de RLS masiva.** Todas las policies (14 migraciones × ~5 policies cada una) usan `auth.institution_id()`. Cambiar el helper afecta a todas simultáneamente. Un despliegue debe ser transaccional o dejar la DB inconsistente.
2. **Ruptura de JWT existentes.** El nuevo hook emitirá claims distintos. Todos los JWT en circulación quedan inválidos → todos los usuarios deben re-login. Aceptable en beta, riesgoso en prod.
3. **Migración de datos.** Cada `profile.institution_id != null` debe generar exactamente una `institution_memberships` con `role` mapeado desde el enum. Migración idempotente pero irreversible.
4. **Casos legacy en `profiles.is_active`.** Ese campo hoy significa "user desactivado". En V2 sería más semántico manejar `membership.status = suspended/revoked` y dejar `profiles.is_active` sólo para desactivar cuentas raíz (lockout global). Requiere decisión de negocio.
5. **Filtrado por rol embebido en queries.** Servicios como `courses.service.ts` cambian su query según `ctx.role`. Con multi-membership, el usuario podría querer ver "todos mis cursos como teacher" o "todos mis cursos como student" — el rol activo lo determina, pero hay que auditar cada query.
6. **Tests smoke.** `scripts/smoke-*.ts` presumen 1 tenant × 1 role. Todos rompen.
7. **Cadenas de FK.** `courses.created_by`, `submissions.student_id`, `grades.teacher_id` referencian `profiles(id)`. Con memberships, un `student_id` sigue siendo un `profile_id`, pero el hecho de que el student *lo sea en esa institución* debe validarse (no en la FK, sino en RLS o en checks aplicativos).
8. **Custom Access Token Hook y `handle_new_user()`** — cualquier cambio requiere permisos en Supabase (auth admin) y coordinación con el dashboard de Supabase. Rollback no trivial.
9. **Doble fuente de verdad JWT ↔ DB.** El middleware hoy revalida `profiles.role`, `institution_id`, `session_version`. Con memberships, debe revalidar `institution_memberships.role`, `status`, `active_membership_id` — cinco columnas más al filtrar.
10. **Riesgo de fuga cross-tenant.** El invariante actual "una request = un tenant" es lo que hace segura la RLS. Con multi-membership el invariante pasa a ser "una request = un tenant activo elegido, distinto por request". Si el `active_membership_id` no se sella firmemente en cookie/JWT y llega vía body/header, se abre una puerta de escalada. Es el riesgo #1 a mitigar en el diseño.

---

## 11. Recomendación final

**No adaptar in-place el repo actual apuntando a la DB en uso.** Los cambios necesarios son estructurales, tocan todas las capas simultáneamente (auth, DB, RLS, servicios, UI) y no admiten un rollout incremental limpio sobre una DB que ya está en drift con el propio código.

**Sí extraer y reutilizar** las piezas maduras del repo (middleware, CSRF, CSP, rate limit, storage, service pattern, UI shell, componentes shadcn, invites como concepto). El detalle está en `EMERGENT_REPO_REUSE_CANDIDATES.md`.

**Ruta propuesta a Codex:**

1. Codex arranca sobre una base V2 nueva (Supabase project separado o schema `nocturna_v2`).
2. Codex implementa el modelo (`institutions`, `profiles`, `roles`, `role_capabilities`, `institution_memberships`, helpers `auth.*` V2, hook V2, RLS V2) primero.
3. Codex integra piezas concretas del repo Emergent — copiando/adaptando archivo por archivo, con cambios de shape puntuales — según el orden del plan.
4. Se valida cada fase contra los usuarios V2 (`admin.v2@…`, `multi.v2@…`, etc.).
5. Sólo cuando V2 esté en verde se define la estrategia de migración de datos reales (backfill de memberships, cutover del hook, rotación de JWT).

Ver `EMERGENT_REPO_INTEGRATION_PLAN_FOR_CODEX.md` para el plan por fases.

---

**Fin del documento.**
