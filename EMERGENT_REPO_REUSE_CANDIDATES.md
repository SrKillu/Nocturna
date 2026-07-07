# EMERGENT · Candidatos de reutilización para Nocturna V2

> **Modo:** solo lectura. No se modifica ningún archivo listado.
> **Objetivo:** decidir, archivo por archivo o carpeta por carpeta, qué del repo Emergent (`/app`) sirve tal cual, qué se adapta, qué se descarta.

**Convención de la columna "Reutilizable":**

- ✅ **Sí** — se puede tomar prácticamente tal cual, con como mucho ajustes de import path o de tipos.
- 🟡 **Parcial** — la lógica es válida pero necesita cambios de shape (rol → capability, institution_id → active membership, etc.).
- ❌ **No** — el archivo está atado al modelo V1 y debe rediseñarse.

**Convención de "Riesgo":** riesgo de trasladarlo tal cual al proyecto V2 (bajo / medio / alto).

---

## 1. Infraestructura / seguridad

| Archivo / carpeta | Qué contiene | Reutilizable | Riesgo | Recomendación |
|---|---|---|---|---|
| `middleware.ts` (root) | Delegador thin al middleware de `lib/supabase/middleware.ts`. | ✅ Sí | Bajo | Copiar tal cual. |
| `lib/supabase/middleware.ts` | Middleware Next.js: CSRF gate, CSP nonce, redirect de rutas protegidas, revalidación JWT vs DB, `TENANT_OPTIONAL_*`, service-role fallback para lookup del propio profile. | 🟡 Parcial | Alto | Reescribir el bloque "DB gate": en vez de leer `profiles.institution_id/role`, leer `institution_memberships` de la membership activa. Conservar toda la arquitectura de CSP/CSRF/nonce y el patrón de emitir `NextResponse` con headers stampados. |
| `lib/security/csrf.ts` + `csrf.client.ts` | Double-submit cookie, whitelist de rutas exentas, `CsrfError` estructurado. | ✅ Sí | Bajo | Portar directamente. Ajustar la whitelist de rutas exentas para V2 (`/api/session/active-membership` no debe ser exento). |
| `lib/security/csp.ts` | Generación de nonce + build de Content-Security-Policy. | ✅ Sí | Bajo | Portar tal cual. |
| `lib/security/sanitize.ts` | Sanitización de strings HTML-ish. | ✅ Sí | Bajo | Portar tal cual. |
| `lib/security/file-magic.ts` | Detección de tipo por magic bytes para upload. | ✅ Sí | Bajo | Portar tal cual. |
| `lib/security/next-param.ts` | Sanitización del parámetro `?next=`. | ✅ Sí | Bajo | Portar tal cual. |
| `lib/rate-limit.ts` | Rate limiter en memoria por IP con presets. | ✅ Sí | Bajo | Portar tal cual; verificar buckets por endpoint V2 (`/api/session/*`, `/api/invites/*`). |
| `lib/errors.ts` | `ApiError`, `toApiErrorResponse`, mapeo de códigos. | ✅ Sí | Bajo | Portar tal cual. |

## 2. Cliente Supabase y tipos

| Archivo / carpeta | Qué contiene | Reutilizable | Riesgo | Recomendación |
|---|---|---|---|---|
| `lib/supabase/client.ts` | Cliente browser. | ✅ Sí | Bajo | Portar tal cual. |
| `lib/supabase/server.ts` | Cliente server SSR con cookies Next.js. | ✅ Sí | Bajo | Portar tal cual. |
| `lib/supabase/service.ts` | Service-role client singleton para operaciones que legítimamente saltan RLS. | ✅ Sí | Bajo | Portar tal cual. Documentar en V2 que el service role sigue siendo **sólo** para: bootstrap, lookup de invite, sync de `app_metadata`, cambio de membership activa. |
| `lib/supabase/env.ts` | `isSupabaseConfigured()` guard para modo placeholder. | ✅ Sí | Bajo | Portar tal cual. |
| `lib/types/database.ts` | Tipos DB manuales (institutions, profiles, courses, enrollments, tasks, submissions, grades). | ❌ No | Alto | Rehacer para el esquema V2 (`institutions`, `profiles`, `roles`, `role_capabilities`, `institution_memberships`, `academic_terms`, `sections`, `section_staff`, `students`, `guardian_links`, etc.). Usar `supabase gen types typescript` sobre el schema V2 en cuanto exista. |
| `lib/types/auth.ts` | `AuthenticatedContext { user, userId, role, institutionId, email }`. | ❌ No | Alto | Rediseñar como `ActiveContext { user, profileId, activeMembership: { id, institutionId, roleKey, capabilities: Set<string> } }`. |

## 3. Auth / sesión

| Archivo / carpeta | Qué contiene | Reutilizable | Riesgo | Recomendación |
|---|---|---|---|---|
| `lib/auth/session.ts` | `validateSession()` (estricta) + `validateSessionLoose()` (para onboarding sin tenant) + mapeo `SessionValidationError → ApiError`. | 🟡 Parcial | Alto | Reemplazar por `validateActiveMembership()` (estricta, exige membership activa) + `validateAuthenticated()` (permite user sin membership, para el selector post-login). Mantener el mismo patrón getUser + DB gate + JWT vs DB checks. |
| `lib/auth/jwt-claims.ts` | Decoder edge-safe del JWT + normalizador de claims (`user_role`, `institution_id`, `is_active`, `session_version`). | 🟡 Parcial | Medio | Ampliar `NormalizedClaims` a V2: `active_membership_id`, `active_institution_id`, `active_role`, `capabilities?: string[]`, `session_version`. Conservar `decodeJwtPayload()` que es edge-safe (no depende de `Buffer`). |
| `lib/auth/error-map.ts` | Mapeo de códigos de error a mensajes UI. | 🟡 Parcial | Bajo | Portar y añadir códigos V2: `no_membership`, `membership_suspended`, `active_membership_required`, `capability_denied`. |
| `app/api/auth/signup/route.ts` + `lib/services/auth.service.ts::bootstrapInstitutionAndAdmin()` | Crea institución + admin en un mismo request, con rollback. | 🟡 Parcial | Alto | Adaptar: crear `institutions` + `profiles` + `institution_memberships(role='owner'/'admin', status='active')`. El rol pasa a ser un lookup por key en `roles`. Mantener el patrón de rollback ante fallos. |
| `app/api/auth/register/route.ts` + `registerPublicUser()` | Registro público con detección de token; crea user + profile + (opcional) enrollment. | 🟡 Parcial | Alto | Reescribir: crear `profiles` + (si hay token) `institution_memberships(status='active')` en la institución del invite + enrollment. Sin token: sólo profile, sin membership → `active_membership_id=null`. |
| `app/api/auth/me/route.ts` | Endpoint self del user con role/institución. | 🟡 Parcial | Bajo | Devolver: `profile` + `memberships[]` + `activeMembership | null` + `capabilities`. |
| `app/api/auth/logout/route.ts` | Cierra la sesión Supabase. | ✅ Sí | Bajo | Portar y limpiar cookie `active_membership_id`. |
| `app/auth/callback/route.ts` | OAuth callback Supabase. | ✅ Sí | Bajo | Portar tal cual; el hook V2 se encarga del resto. |

## 4. RBAC frontend

| Archivo / carpeta | Qué contiene | Reutilizable | Riesgo | Recomendación |
|---|---|---|---|---|
| `lib/rbac/nav.ts` | Lista de items de navegación con filtro `roles?: UserRole[]`. | 🟡 Parcial | Bajo | Reemplazar `roles?: UserRole[]` por `capability?: string` (o `capabilities?: string[]`). Los grupos "Espacio" / "Gestión" se mantienen. |
| `lib/rbac/labels.ts` | Labels humanos para roles. | 🟡 Parcial | Bajo | Ampliar con `owner`, `assistant`, `guardian`, `support`. |
| `components/layout/sidebar.tsx`, `mobile-sidebar.tsx`, `topbar.tsx`, `app-shell.tsx` | Shell + sidebar filtrado por rol + topbar con avatar/email. | 🟡 Parcial | Bajo | Añadir `MembershipSwitcher` en topbar. Sidebar se alimenta ahora de `capabilities` en lugar de `role`. |

## 5. Servicios de dominio

Ninguno se descarta completo, pero todos requieren dos cambios uniformes:

1. Cambiar la firma de entrada de `AuthenticatedContext` a `ActiveContext` (rol y `institutionId` vienen ahora de `activeMembership`).
2. Cambiar los `if (ctx.role === 'x')` por `hasCapability(ctx, 'capability.key')` o por lookup de rol en la membership activa cuando la capability sea insuficiente.

| Archivo | Qué contiene | Reutilizable | Riesgo | Recomendación |
|---|---|---|---|---|
| `lib/services/auth.service.ts` | Bootstrap institution+admin, invitar user, `updateTenantUser`, `registerPublicUser`. | 🟡 Parcial | Alto | Reescribir los tres flujos: bootstrap crea memberships; invitar crea membership; `updateTenantUser` opera sobre la membership objetivo, no sobre `profiles.role`. |
| `lib/services/invites.service.ts` | QRs de invitación (teacher + student), lookup, consume. | 🟡 Parcial | Medio | Consume debe crear `institution_memberships(status='active')` y, si es student, `enrollments`. Mantener toda la validación (revoked, used, expires_at) y el patrón de service role para lookup pre-auth. |
| `lib/services/courses.service.ts` | CRUD cursos, listado por rol, staff-only insert. | 🟡 Parcial | Medio | Filtros por rol pasan a filtros por capability + rol de la membership activa. Los cursos siguen siendo tenant-scoped; añadir `section_id` cuando exista. |
| `lib/services/enrollments.service.ts` | Matriculación de estudiantes. | 🟡 Parcial | Medio | Validar que el `student_id` sea profile con membership `student` `active` en la misma institución. |
| `lib/services/tasks.service.ts`, `submissions.service.ts`, `grades.service.ts`, `final-grades.service.ts` | Ciclo tarea-entrega-calificación. | 🟡 Parcial | Medio | Ajustar checks de rol; considerar rol `assistant` (permisos parciales sobre grades) al mapear capabilities. |
| `lib/services/daily-work.service.ts` | Trabajos cotidianos + entregas. | 🟡 Parcial | Medio | Idem. |
| `lib/services/messages.service.ts` | Chat con polling. | 🟡 Parcial | Medio | Chat 1-a-1 y grupal deben respetar aislamiento por institución activa. Migración a Supabase Realtime queda fuera de scope V2 inicial. |
| `lib/services/materials.service.ts` | Materiales por curso. | 🟡 Parcial | Bajo | Cambio menor de checks de rol. |
| `lib/services/students.service.ts`, `teachers.service.ts` | Listados de miembros por rol. | 🟡 Parcial | Medio | Ahora leen `institution_memberships` filtrado por `role.key` = 'student'/'teacher'. |
| `lib/services/dashboard.service.ts` | Agregador para el home. | 🟡 Parcial | Bajo | Ramificaciones `ctx.role === 'student|teacher|admin'` pasan a leer del rol activo. |
| `lib/services/files.service.ts` | Storage confirm/upload/download. | ✅ Sí | Bajo | Portar tal cual (el bucket es tenant-scoped por path). Ajustar path a `attachments/<institution_id>/…` si en V2 se consolidan buckets. |
| `lib/services/audit.service.ts` | Wrapper de inserts en `audit_log`. | ✅ Sí | Bajo | Portar. Añadir `membership_id` en `metadata` para trazabilidad. |
| `lib/validations/*.ts` | Zod schemas por recurso. | 🟡 Parcial | Bajo | Portar; extender `publicRegisterSchema` (V2 puede exigir "quiero unirme a X institución"). |
| `lib/invites/types.ts` | Tipos puros de invitación. | ✅ Sí | Bajo | Portar. |
| `lib/api/*.ts` | Utilidades comunes para route handlers. | ✅ Sí | Bajo | Portar. |

## 6. Route Handlers (`app/api/**`)

Todos siguen el mismo patrón: parsear → validar (zod) → autenticar (`validateSession`) → autorizar (rol) → delegar a un servicio → responder con `NextResponse.json`. El patrón es reutilizable.

| Ruta | Reutilizable | Riesgo | Recomendación |
|---|---|---|---|
| `POST /api/auth/signup` | 🟡 Parcial | Alto | Reescribir bootstrap V2. |
| `POST /api/auth/register` | 🟡 Parcial | Alto | Reescribir para crear membership pending/active. |
| `GET /api/auth/me` | 🟡 Parcial | Bajo | Extender payload. |
| `POST /api/auth/logout` | ✅ | Bajo | Portar; limpiar cookie `active_membership_id`. |
| `GET /api/health` | ✅ | Bajo | Portar. |
| `POST /api/audit/log` | ✅ | Bajo | Portar. |
| `POST /api/session/active-membership` (**NUEVO**) | ❌ | Alto (crítico) | No existe. Crear en V2: valida membership del user en la DB, setea cookie httpOnly + registra en `membership_session_selections`. |
| `GET/POST /api/courses`, `/api/courses/[id]/*` | 🟡 Parcial | Medio | Ajustar. |
| `GET/POST /api/tasks`, `/api/tasks/[id]`, `/api/submissions/*`, `/api/materials/*`, `/api/daily-work/*` | 🟡 Parcial | Medio | Ajustar. |
| `GET/POST /api/invites/*` | 🟡 Parcial | Medio | Ajustar consume para membership. |
| `GET/POST /api/institution/users`, `/api/admin/*` | 🟡 Parcial | Alto | Toda operación cross-user pasa por memberships. |
| `GET/POST /api/files/*` | ✅ | Bajo | Portar. |

## 7. UI (`app/(auth)`, `app/(dashboard)`, `components/**`)

| Área | Reutilizable | Riesgo | Recomendación |
|---|---|---|---|
| `app/(auth)/login/`, `signup/`, `auth/register/`, `auth/pending/` | 🟡 Parcial | Bajo | Portar layout/UX. Post-login añadir paso `/select-membership` si el user tiene 2+ memberships. |
| `app/(dashboard)/dashboard/page.tsx` + `components/dashboard/*` | 🟡 Parcial | Bajo | Adaptar `WelcomeCard` para mostrar institución + rol activo. `JoinInstitutionPanel` reutilizable, cambia la mutación. |
| `app/(dashboard)/admin/**` | 🟡 Parcial | Medio | Sólo visible con capability `users.manage`/`institution.manage`. |
| `app/(dashboard)/courses/**`, `tasks/**`, `submissions/**`, `grades/**`, `materials/**`, `chat/**`, `invites/**`, `invite/[token]`, `teachers/**` | 🟡 Parcial | Medio | Portar; añadir guards por capability. Todos los componentes de listado ya reciben datos vía servicios, el cambio se concentra en los `page.tsx`. |
| `components/ui/*` (shadcn) | ✅ Sí | Bajo | Portar tal cual. |
| `components/layout/{app-shell,sidebar,mobile-sidebar,topbar}` | 🟡 Parcial | Bajo | Añadir switcher de membership. |
| `components/dashboard/join-institution-panel.tsx` | 🟡 Parcial | Bajo | Portar; la acción "unirme" ahora crea `institution_memberships`. |
| `components/invites/*` (QR card, consume UI) | ✅ Sí | Bajo | Portar; sólo cambia el backend que atiende el consume. |
| `components/theme-provider.tsx`, `theme-toggle.tsx` | ✅ Sí | Bajo | Portar. |
| `components/skeletons/*` | ✅ Sí | Bajo | Portar. |
| `app/globals.css`, `tailwind.config.js`, `components.json`, `postcss.config.js` | ✅ Sí | Bajo | Portar. |

## 8. Base de datos y migraciones (`supabase/migrations/*`)

| Archivo | Contenido | Reutilizable | Riesgo | Recomendación |
|---|---|---|---|---|
| `0001_helper_functions.sql` | `auth.institution_id()`, `auth.user_role()`, `auth.is_super_admin()`, enum `user_role`, `submission_status`, trigger `handle_new_user()`. | ❌ | Alto | Reescribir helpers para V2 (`auth.active_membership_id()`, `auth.active_institution_id()`, `auth.active_role()`, `auth.has_capability(text)`). Enum `user_role` se convierte en tabla `roles`. Trigger crea `profiles` sin institución. |
| `0002_core_tables.sql` | Tablas base V1 con `institution_id NOT NULL default auth.institution_id()`. | 🟡 Parcial | Alto | Retener columnas académicas (`courses`, `enrollments`, `tasks`, `submissions`, `grades`, `audit_log`); reemplazar la default por el helper V2; añadir `roles`, `role_capabilities`, `institution_memberships`, `academic_terms`, `sections`, `section_staff`, `students`, `guardian_links`. |
| `0003_indexes.sql` | Índices sobre tablas V1. | 🟡 Parcial | Bajo | Portar y ampliar con índices sobre memberships (`profile_id`, `institution_id`, `status`). |
| `0004_triggers.sql` | Triggers `update_updated_at`. | ✅ | Bajo | Portar. |
| `0005_rls_policies.sql` | RLS de todas las tablas V1. | ❌ | Alto | Reescribir 100 %. El patrón (`using` + `with check`) se mantiene, cambia el predicado. |
| `0006_auth_hook.sql` + `0008_auth_hardening.sql` | Custom Access Token Hook que inyecta `user_role`/`institution_id`/`is_active`/`session_version`. | ❌ | Alto | Reescribir para inyectar `active_membership_id`, `active_institution_id`, `active_role`, `is_active`, `session_version`. Considerar si `capabilities[]` va en el JWT (rápido) o en la DB (siempre fresco). |
| `0007_storage.sql` + `0010_storage_hardening.sql` | Buckets con path institution-scoped. | ✅ | Bajo | Portar; validar que el path incluya `institution_id` de la membership activa. |
| `0009_business_rpcs.sql` | RPCs de negocio (p.ej. `student_pending_task_count`). | 🟡 Parcial | Medio | Portar y ajustar predicados por membership. |
| `0011_courses_insert_staff.sql` | Ajuste RLS `courses_insert_staff`. | 🟡 Parcial | Medio | Portar y traducir a capability. |
| `0016_tasks_attachments.sql` | Tabla de adjuntos de tareas. | 🟡 Parcial | Medio | Portar; RLS via helper V2. |
| `0020_invites.sql` | `teacher_invites` + `student_invites` + RLS con claims inline. | 🟡 Parcial | Medio | Portar; consume ahora crea membership. Se necesita además que la DB actual (no repo) tenga `used/used_at/used_by/revoked/email_hint` — pero eso es un dato del proyecto, no del rediseño. |
| `0022_daily_work.sql` | `daily_work` + submissions + RLS. | 🟡 Parcial | Medio | Portar. |

## 9. Seed y scripts

| Archivo | Contenido | Reutilizable | Riesgo | Recomendación |
|---|---|---|---|---|
| `scripts/seed.ts` | Seed idempotente: 1 institución + admin/teacher/student + course + task + submission + grade. | ❌ | Medio | Reescribir para V2: 2 instituciones + roles seed + memberships (incluyendo el user `multi.v2` en dos tenants, `nomembership.v2` sin ninguna, `student.suspended.v2` con status `suspended`). |
| `scripts/smoke-auth.ts` | Smoke test del login. | 🟡 Parcial | Bajo | Portar y añadir pasos de selección de membership. |
| `scripts/smoke-register.ts` | Smoke test del registro público. | 🟡 Parcial | Bajo | Portar. |
| `scripts/smoke-consume-invite.ts` | Smoke test del consume. | 🟡 Parcial | Bajo | Portar. |
| `scripts/smoke-post-course.ts` | Smoke test creación de curso. | 🟡 Parcial | Bajo | Portar. |
| `scripts/check-tables.ts`, `check-daily-work.ts`, `inspect-jwt.ts`, `probe-daily-work.ts` | Utilidades de diagnóstico. | ✅ Sí | Bajo | Portar tal cual; `inspect-jwt.ts` especialmente útil para debug V2. |

## 10. Tests

| Archivo / carpeta | Contenido | Reutilizable | Riesgo | Recomendación |
|---|---|---|---|---|
| `tests/unit/*` | Unit tests de utilidades puras (csrf, sanitize, next-param, jwt-claims, etc.). | ✅ Sí | Bajo | Portar. |
| `tests/e2e/*` | E2E vitest de flujos completos. | 🟡 Parcial | Bajo | Portar; los que dependan de `role`/`institution_id` en JWT deben ajustar el shape. |
| `vitest.config.ts` | Config de vitest. | ✅ Sí | Bajo | Portar. |

## 11. Configuración y raíz

| Archivo | Contenido | Reutilizable | Riesgo | Recomendación |
|---|---|---|---|---|
| `package.json` | Dependencias, scripts. | 🟡 Parcial | Bajo | Portar la lista; scripts nuevos (`seed:v2`, etc.) se añaden aparte. |
| `tsconfig.json`, `tsconfig.tsbuildinfo` | Config TS estricta. | ✅ Sí | Bajo | Portar. |
| `tailwind.config.js`, `postcss.config.js`, `components.json` | Tailwind + shadcn. | ✅ Sí | Bajo | Portar. |
| `next.config.js` | Config Next. | ✅ Sí | Bajo | Portar. |
| `types/*` | Tipos globales. | ✅ Sí | Bajo | Portar. |
| `.env` | Variables sensibles. | ❌ | Alto | **NO copiar**. El nuevo proyecto V2 gestiona su propio `.env`. Documentar el listado de claves esperadas (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) sin valores. |
| `memory/`, `test_reports/`, `test_result.md` | Notas de trabajo del entorno Emergent. | ❌ | Bajo | No portar; son artefactos de este runner. |

---

## 12. Piezas peligrosas — no arrastrar tal cual

Estas piezas deben rediseñarse antes de tocarlas, no traducirse línea a línea:

1. **`profiles.institution_id` como campo directo.** Todo lo que lo lee/escribe debe pasar por `institution_memberships`.
2. **`profiles.role` como enum.** Todas las comparaciones `role === 'x'` deben rediseñarse contra capabilities o contra el rol de la membership activa.
3. **`custom_access_token_hook` V1.** Emite un JWT con la forma incorrecta para V2; introducirlo hoy en el proyecto V2 rompería el hook nuevo silenciosamente.
4. **`handle_new_user()` V1.** Presume que `raw_app_meta_data.institution_id` es el destino final. En V2 el nuevo user rara vez llega con institución en `raw_app_meta_data`.
5. **`auth.institution_id()` / `auth.user_role()`.** Su presencia en el schema `auth` de una DB V2 sería confusa; renombrar o reubicar en `public` con nombres V2.
6. **RLS con predicado `institution_id = auth.institution_id()`.** Copiar sólo la estructura del patrón, no los predicados.
7. **`validateSession()` V1 y sus llamadas.** Cada handler debe migrar a `validateActiveMembership()`.
8. **`app_metadata.institution_id` como fuente de tenant.** En V2 el "tenant activo" vive en `active_membership_id` (JWT) + tabla `institution_memberships`. `app_metadata` no puede tener un scalar `institution_id`.
9. **`is_active` en profile como flag de tenant.** En V2 la semántica correcta es `membership.status`. `profile.is_active` sólo debería significar "cuenta raíz deshabilitada".
10. **Bucket `attachments` con path derivado de `institution_id` del JWT.** Al haber activa membership, el path debe derivarse de la membership activa, no del claim único.

---

**Fin del documento.**
