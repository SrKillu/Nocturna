# EMERGENT · Plan de integración para Codex → Nocturna V2

> **Modo:** solo lectura. Este plan no se ejecuta desde el runner Emergent. Es la especificación que Codex seguirá en el proyecto V2.
> **Meta:** describir, por fases pequeñas y verificables, cómo Codex debe absorber piezas del repo Emergent (`/app`) hacia una base V2 nueva, sin ejecutar migraciones ni tocar producción durante este documento.

---

## 0. Reglas del plan

- **Ninguna fase modifica el repo Emergent actual.** Toda la modificación ocurre en el proyecto V2 destino.
- **Ninguna fase toca la DB en uso.** Las migraciones se preparan y validan contra un Supabase V2 separado.
- Cada fase termina con criterios de aceptación verificables (`smoke`, `curl`, `vitest`, o inspección manual de RLS).
- Fases indicadas como **[HUMANO]** requieren decisión / credenciales / activación en el dashboard de Supabase y no pueden ser hechas por Codex solo.
- El orden es estricto: no comenzar la fase N+1 sin cerrar la N.

---

## Fase 1 · Lectura y catalogación (Codex solo lee)

**Objetivo:** que Codex construya su propio índice mental del repo Emergent y del proyecto V2 destino sin escribir nada aún.

Actividades:

1. Codex clona/monta el repo Emergent en modo lectura.
2. Codex genera un índice del árbol (`fd -t f`) y de las exportaciones públicas de `lib/**` (`grep -rn 'export '`).
3. Codex lee los tres documentos entregables:
   - `EMERGENT_REPO_NOCTURNA_ADAPTATION_AUDIT.md`
   - `EMERGENT_REPO_REUSE_CANDIDATES.md`
   - Este documento.
4. Codex inventaría las migraciones SQL y el orden en el que se aplicaron.
5. Codex verifica el estado actual del proyecto V2 destino (repo vacío, o repo semilla con dependencias).

Criterios de aceptación:

- Codex responde correctamente a preguntas sobre "¿dónde vive el helper X?", "¿qué migración introduce la tabla Y?" sin releer.
- Codex identifica cada fila de `EMERGENT_REPO_REUSE_CANDIDATES.md` con su archivo real.
- No se ha escrito ni una sola línea en el proyecto V2.

---

## Fase 2 · Documentación del contrato V2 (Codex escribe SOLO docs)

**Objetivo:** dejar por escrito, en el proyecto V2, la interfaz técnica antes de programarla. Es la fase de "diseño".

Entregables (documentos en `/docs/v2/` del proyecto V2):

1. `docs/v2/data-model.md`
   - DDL propuesto para: `institutions`, `profiles`, `roles`, `role_capabilities`, `institution_memberships`, `academic_terms`, `sections`, `section_staff`, `students`, `guardian_links`, `enrollments`, más migraciones equivalentes a las de Emergent (`courses`, `tasks`, `submissions`, `grades`, `materials`, `messages`, `daily_work`, `daily_work_submissions`, `teacher_invites`, `student_invites`, `audit_log`).
   - Contratos de estados (`membership.status ∈ {active, pending, suspended, revoked}`).
   - FKs, uniques, checks.
2. `docs/v2/rls.md`
   - Patrón: `institution_id = auth.active_institution_id()`.
   - Helpers `auth.active_membership_id() / active_institution_id() / active_role() / has_capability(text)`.
   - Ejemplos concretos para cada tabla.
3. `docs/v2/auth.md`
   - Flujo login → selector de membership → cookie `active_membership_id` (httpOnly, SameSite=Lax, Secure) → JWT refresh (custom_access_token_hook lee cookie/tabla y emite `active_*` claims).
   - Detalle del hook: firma, lecturas, invariantes, permisos (`supabase_auth_admin`).
   - Comportamiento con 0 memberships, 1 membership, N memberships.
   - Comportamiento con membership suspended/revoked.
4. `docs/v2/capabilities.md`
   - Catálogo cerrado inicial: `courses.read`, `courses.write`, `students.read`, `students.write`, `sections.manage`, `attendance.write`, `grades.write`, `reports.export`, `users.manage`, `institution.manage`, `invites.manage`, `materials.write`, `messages.write`, `daily_work.write`.
   - Mapeo `role.key → capability.key[]` sugerido para `owner`, `admin`, `teacher`, `assistant`, `student`, `guardian`, `support`.
5. `docs/v2/api-contract.md`
   - Rutas nuevas:
     - `GET /api/session/memberships` → memberships del user.
     - `POST /api/session/active-membership` (body `{ membership_id }`) → setea cookie + registra selection.
     - `DELETE /api/session/active-membership` → limpia selección.
     - `GET /api/auth/me` → devuelve `profile`, `memberships[]`, `activeMembership`, `capabilities[]`.
   - Rutas equivalentes a V1 (`/api/courses`, `/api/tasks`, `/api/invites/*`, etc.) con la nueva `ActiveContext`.
6. `docs/v2/testing-strategy.md`
   - Usuarios seed: `admin.v2`, `teacher.v2`, `student.v2`, `student.suspended.v2`, `nomembership.v2`, `multi.v2`.
   - Matriz de casos: login con 0 memberships → `MEMBERSHIP_REQUIRED`; login con 1 → auto-activada; login con N → selector; cambio de membership activa → JWT nuevo con `active_*` distintos; suspended → 403 en toda ruta protegida; capability denegada → 403 con código estable.

Criterios de aceptación:

- Los 6 documentos existen y están internamente coherentes (mismo nombre de columnas, mismos nombres de capabilities, mismas cookies).
- Codex es capaz de responder "¿cómo se autoriza X?" apuntando a un documento.
- **No se ha tocado código de aplicación aún.**

---

## Fase 3 · Extracción segura de piezas reutilizables (Codex copia + adapta con cambios mínimos)

**Objetivo:** portar del repo Emergent al proyecto V2 todas las piezas etiquetadas ✅ en `EMERGENT_REPO_REUSE_CANDIDATES.md`, sin lógica V2 nueva.

Orden sugerido (cada bullet es un commit atómico):

1. **Fundamentos.**
   - `lib/errors.ts`, `lib/security/{csrf.ts, csrf.client.ts, csp.ts, sanitize.ts, next-param.ts, file-magic.ts}`.
   - `lib/rate-limit.ts`.
   - `lib/supabase/{client.ts, server.ts, service.ts, env.ts}` (con `.env` del proyecto V2, nunca copiando valores del Emergent).
   - `tests/unit/*` que sólo dependan de utilidades puras.
   - Config: `tsconfig.json`, `tailwind.config.js`, `postcss.config.js`, `components.json`, `next.config.js`, `middleware.ts` (root delegador).
2. **UI base.**
   - `components/ui/*` (shadcn), `components/theme-*`, `components/skeletons/*`.
   - `app/globals.css`, `app/layout.tsx`.
3. **Auth infra reutilizable.**
   - `lib/auth/jwt-claims.ts` con el shape original (V1). *Sólo estructural; los claims V2 se añaden en la Fase 4.*
   - `lib/security/*` ya cubierto.
4. **Route utilities.**
   - `lib/api/*` (utilidades de handler).
5. **Scripts diagnóstico.**
   - `scripts/inspect-jwt.ts`, `scripts/check-tables.ts` (adaptados a nombres V2 cuando aplique en la Fase 5).

Criterios de aceptación:

- El proyecto V2 compila (`yarn build`) sin lógica de negocio todavía.
- `vitest run tests/unit` en verde.
- No hay referencias a `profiles.role` / `profiles.institution_id` en las piezas portadas.

---

## Fase 4 · Modelo V2 en Supabase (Codex prepara migraciones; humano las ejecuta)

**Objetivo:** dejar migraciones idempotentes que instauren el modelo V2 en un Supabase separado.

Codex escribe en `supabase/migrations_v2/` (nombres 0001–0010):

1. `0001_extensions_and_enums.sql` — `pgcrypto`, enums operativos (`membership_status`, `submission_status`, `academic_term_status`, etc.).
2. `0002_core_v2.sql` — `institutions`, `profiles`, `roles`, `role_capabilities`, `institution_memberships`, `membership_session_selections`.
3. `0003_helpers.sql` — `auth.active_membership_id()`, `auth.active_institution_id()`, `auth.active_role()`, `auth.has_capability(text)`.
4. `0004_academic.sql` — `academic_terms`, `courses`, `sections`, `section_staff`, `students`, `guardian_links`, `enrollments`.
5. `0005_domain.sql` — `tasks`, `submissions`, `grades`, `materials`, `messages`, `daily_work`, `daily_work_submissions`, `teacher_invites`, `student_invites`, `audit_log`.
6. `0006_indexes.sql` — todos los índices por `institution_id`, `profile_id`, `status`, FKs frecuentes.
7. `0007_rls.sql` — RLS de todas las tablas con el patrón V2.
8. `0008_auth_hook.sql` — nuevo `custom_access_token_hook`: lee `membership_session_selections` del user y emite `active_membership_id`, `active_institution_id`, `active_role`, `session_version`. Fallback bien definido si no hay selection.
9. `0009_seed_catalog.sql` — semilla del catálogo `roles` + `role_capabilities` (idempotente vía `on conflict do nothing`).
10. `0010_storage.sql` — buckets + policies con path derivado de `active_institution_id`.

Criterios de aceptación:

- Cada migración es idempotente (`create if not exists`, `on conflict do nothing`).
- Documentación en cabecera de cada archivo explica qué introduce y qué invariantes preserva.
- Codex genera además una checklist de verificación (`docs/v2/db-checklist.md`) con SELECTs de comprobación (row counts, `pg_policies`, `pg_proc` para helpers).

**[HUMANO]** El usuario aplica las migraciones al Supabase V2 y activa el hook en `Authentication → Hooks → Custom Access Token`.

Criterios de verificación post-ejecución (humano ejecuta, Codex describe):

- `select * from pg_policies where schemaname='public'` — coincide con el listado esperado.
- `select proname from pg_proc where pronamespace = 'auth'::regnamespace and proname like 'active_%'` — 4 funciones.
- `select count(*) from public.roles` = 7.
- `select count(*) from public.role_capabilities` > 0.

---

## Fase 5 · Adaptación a active membership (Codex escribe la lógica V2)

**Objetivo:** portar servicios, handlers y páginas de Emergent al proyecto V2, aplicando los cambios de shape.

Sub-fases:

### 5.1 Núcleo de sesión

1. `lib/types/database.ts` → regenerar con `supabase gen types typescript`.
2. `lib/types/auth.ts` → `ActiveContext { user, profileId, activeMembership: { id, institutionId, roleKey, capabilities: Set<string> }, isAuthenticatedOnly }`.
3. `lib/auth/jwt-claims.ts` → extender `NormalizedClaims` con `active_*`.
4. `lib/auth/session.ts` → dos funciones:
   - `validateAuthenticated()` — sólo exige user + profile; NO exige membership. Usado en `/dashboard`, selector de membership, `/api/auth/me`, `/api/session/*`, `/api/invites/consume`, `/api/invites/lookup`.
   - `validateActiveMembership()` — exige `active_membership_id` en JWT + membership fresca en DB (`status='active'`) + `session_version` OK. Usado en todos los handlers de dominio.
5. `lib/supabase/middleware.ts` → V2:
   - JWT gate por `active_membership_id`.
   - DB gate contra `institution_memberships` (join a `roles` para `roleKey`).
   - Mantener `TENANT_OPTIONAL_*` para las rutas listadas arriba.
6. `middleware.ts` root → sin cambios; sigue delegando.

### 5.2 Rutas de sesión y membership

1. `app/api/session/memberships/route.ts` → `GET`.
2. `app/api/session/active-membership/route.ts` → `POST`, `DELETE`.
3. `app/api/auth/me/route.ts` → devuelve profile + memberships + activeMembership + capabilities.
4. `app/(auth)/select-membership/page.tsx` → UI post-login con listado de memberships (o auto-redirect si es 1).

### 5.3 Registro y bootstrap

1. `lib/services/auth.service.ts` → `bootstrapInstitutionAndOwner()` (renombrado): crea `institutions`, `profiles`, `institution_memberships(role='owner', status='active')`. Rollback en cascada mantenido.
2. `registerPublicUser()`: crea profile + (si token) membership `active` + enrollment. Sin token: sólo profile.
3. `app/api/auth/signup/route.ts`, `app/api/auth/register/route.ts` → ajustar payload response.

### 5.4 Dominio (una PR por servicio)

Orden sugerido, del más simple al más complejo:

1. `audit.service.ts` (sólo añade `membership_id` al metadata).
2. `files.service.ts` (path incluye `active_institution_id`).
3. `materials.service.ts`.
4. `daily-work.service.ts`.
5. `courses.service.ts`.
6. `enrollments.service.ts`.
7. `tasks.service.ts`.
8. `submissions.service.ts`.
9. `grades.service.ts` + `final-grades.service.ts`.
10. `messages.service.ts`.
11. `students.service.ts`, `teachers.service.ts` (leen `institution_memberships` filtrado por `role.key`).
12. `invites.service.ts` (consume crea membership).
13. `dashboard.service.ts` (agregador; se toca de último).

Cada PR incluye:

- Cambio de servicio.
- Cambio del/los route handler(s) que lo usan.
- Cambio de la/s página/s que consumen los datos.
- Tests unit + smoke actualizados.

### 5.5 UI y navegación

1. `lib/rbac/nav.ts` → items con `capability?: string`.
2. `components/layout/{sidebar,mobile-sidebar,topbar,app-shell}.tsx` → añadir `MembershipSwitcher`.
3. `components/dashboard/join-institution-panel.tsx` → acción crea membership.
4. `components/auth/*` → post-login redirige a `/select-membership` si aplica.
5. `components/invites/*` → sin cambios lógicos, sólo shape del backend.
6. `app/(dashboard)/**` → cambia el `validateSession` por `validateActiveMembership` y las lecturas de capability.

Criterios de aceptación de la Fase 5:

- El proyecto V2 compila.
- `yarn vitest run` en verde.
- Todos los `page.tsx` protegidos usan `validateActiveMembership()`.
- El único lugar en la app donde aparece un literal de rol es en la Fase 6 (seed) y en las labels; ningún gate de negocio usa `role === 'x'`.

---

## Fase 6 · Datos de prueba y verificación end-to-end (Codex escribe seed; humano ejecuta)

**Objetivo:** dejar un seed idempotente que instale los usuarios V2 requeridos y permita correr los flujos.

`scripts/seed.v2.ts` crea:

- Instituciones: `Nocturna Demo`, `Colegio X`.
- Roles ya sembrados por `0009_seed_catalog.sql`; sólo linkea.
- Users:
  - `admin.v2@nocturna.test` — profile + membership(`Nocturna Demo`, `admin`, `active`).
  - `teacher.v2@nocturna.test` — profile + membership(`Nocturna Demo`, `teacher`, `active`).
  - `student.v2@nocturna.test` — profile + membership(`Nocturna Demo`, `student`, `active`).
  - `student.suspended.v2@nocturna.test` — profile + membership(`Nocturna Demo`, `student`, `suspended`).
  - `nomembership.v2@nocturna.test` — profile sin memberships.
  - `multi.v2@nocturna.test` — profile + membership(`Nocturna Demo`, `admin`, `active`) + membership(`Colegio X`, `teacher`, `active`).
- Contenido mínimo: 1 `academic_term`, 1 `course`, 1 `section`, 1 `enrollment`, 1 `task`, 1 `submission`, 1 `grade`.

Actualizaciones de smoke tests (`scripts/smoke-*.ts` V2):

- `smoke-login-single-membership.ts`.
- `smoke-login-multi-membership.ts` (verifica que `active_membership_id` no viene hasta que el user llame a `POST /api/session/active-membership`).
- `smoke-suspended-membership.ts` (verifica 403).
- `smoke-no-membership.ts` (verifica `MEMBERSHIP_REQUIRED`).
- `smoke-capability-denied.ts` (verifica 403 estable).
- `smoke-cross-tenant-fuga.ts` (verifica que `multi.v2` con membership en X no ve datos de Nocturna Demo, y viceversa).

Criterios de aceptación:

- Seed idempotente: `yarn tsx scripts/seed.v2.ts` dos veces seguidas termina sin error y sin datos duplicados.
- Todos los smoke pasan.
- `curl -H 'Cookie: sb-…' http://localhost:3000/api/auth/me` para los 6 users devuelve payloads coherentes.

---

## Fase 7 · Revisión humana y decisión de rollout (fuera de Codex)

**Objetivo:** el usuario / equipo Nocturna toma la decisión de si:

- (a) el proyecto V2 es un reemplazo greenfield del actual (recomendado si el volumen de datos legacy es bajo o si se ofrece migración manual);
- (b) se planifica una **migración de datos** de la DB Emergent V1 → Supabase V2 (backfill de memberships desde `profiles.institution_id + role`, mantenimiento de enrollments/tasks/submissions/grades por PK, invalidación total de JWT).

Codex prepara sólo el **script de backfill de memberships** en `scripts/backfill-v1-to-v2.ts` (idempotente, dry-run por defecto), documentando:

- Reglas de mapeo `user_role → role.key`.
- Reglas de mapeo `is_active → membership.status`.
- Comportamiento sobre `profiles` con `institution_id = null` (se convierten en usuarios sin membership).
- Verificaciones post-backfill (counts, comprobación de que todo `institution_id` en tablas de dominio existe en `institution_memberships` para al menos un user).

Este script no se ejecuta como parte del plan; sólo se entrega.

---

## Anexo A · Mapa de piezas Emergent → destino V2

Tabla resumen del origen y destino de las piezas ✅/🟡. Los ❌ **no** se copian.

| Origen Emergent | Destino V2 | Fase |
|---|---|---|
| `middleware.ts` | `middleware.ts` | 3 |
| `lib/supabase/{client,server,service,env}.ts` | idem | 3 |
| `lib/supabase/middleware.ts` | `lib/supabase/middleware.ts` (con DB gate V2) | 5.1 |
| `lib/security/*` | `lib/security/*` | 3 |
| `lib/rate-limit.ts`, `lib/errors.ts` | idem | 3 |
| `lib/auth/jwt-claims.ts` | idem, ampliado | 5.1 |
| `lib/auth/session.ts` | `lib/auth/session.ts` (dos validadores V2) | 5.1 |
| `lib/auth/error-map.ts` | idem, ampliado | 5.1 |
| `lib/rbac/{nav,labels}.ts` | idem, capability-driven | 5.5 |
| `lib/services/*.service.ts` | `lib/services/*.service.ts` con `ActiveContext` | 5.4 |
| `lib/validations/*` | idem, ampliado | 5.3 y 5.4 |
| `lib/api/*` | idem | 3 |
| `app/api/health/route.ts`, `app/api/audit/log/route.ts`, `app/api/files/*`, `app/api/auth/logout/route.ts` | idem | 3 y 5.2 |
| `app/api/auth/{signup,register,me}/route.ts` | idem, adaptado | 5.3 y 5.2 |
| `app/api/session/*/route.ts` | nuevos | 5.2 |
| `app/api/courses/*`, `tasks/*`, `submissions/*`, `materials/*`, `daily-work/*`, `invites/*`, `institution/*`, `admin/*` | idem, adaptado | 5.4 |
| `app/(auth)/*` | idem + `/select-membership` | 5.2 y 5.5 |
| `app/(dashboard)/*` | idem, adaptado | 5.4 y 5.5 |
| `components/ui/*`, `theme-*`, `skeletons/*` | idem | 3 |
| `components/layout/*` | idem + `MembershipSwitcher` | 5.5 |
| `components/{dashboard,courses,tasks,submissions,grades,materials,chat,invites,teachers,admin,auth}/*` | idem, adaptado | 5.4 y 5.5 |
| `scripts/inspect-jwt.ts`, `check-tables.ts`, `check-daily-work.ts`, `probe-daily-work.ts` | idem | 3 |
| `scripts/seed.ts`, `smoke-*.ts` | `seed.v2.ts`, `smoke-*.v2.ts` | 6 |
| Migraciones `0001..0022` | no se copian; V2 usa `migrations_v2/` nuevas | 4 |

---

## Anexo B · Invariantes de seguridad que V2 debe preservar (no romper)

Estos invariantes ya existen en V1 y se dan por asumidos en V2:

1. **`supabase.auth.getUser()` siempre es la fuente de autenticidad.** `getSession()` nunca decide autorización.
2. **CSP con nonce en cada request** (estampado en el middleware).
3. **CSRF double-submit** para métodos mutantes, con whitelist mínima.
4. **RLS forzada** (`force row level security`) en cada tabla tenant-scoped.
5. **Service role client sólo del lado server**, aislado en `lib/supabase/service.ts`, con usos documentados y contados.
6. **`audit_log` inmutable** a nivel fila (RLS sin UPDATE/DELETE).
7. **JWT re-validado contra DB** por cada request protegida — el JWT solo es válido si la DB confirma el estado.
8. **`session_version`** como mecanismo de invalidación remoto. En V2 se mantiene, ahora asociado a `institution_memberships` (o compartido si se decide un único contador por profile).

---

## Anexo C · Casos que Codex debe probar antes de dar V2 por listo

Cada caso debe pasar en el smoke correspondiente antes de considerar completada la Fase 6:

- **Login con 1 membership** → `active_*` viene ya en el primer JWT tras el auto-activate.
- **Login con 0 memberships** → `/api/auth/me` devuelve `memberships: []`; toda ruta de dominio devuelve `403 MEMBERSHIP_REQUIRED`.
- **Login con N memberships** → `active_*` es null hasta que el user llame a `POST /api/session/active-membership`.
- **Cambio de membership activa** → nuevo JWT con nuevo `active_*`; recursos accesibles cambian; el user antiguo JWT queda inválido tras el cambio (session_version o rotación de token).
- **Membership suspended** → toda ruta protegida da 403; el user aún puede llegar a `/select-membership` y elegir otra membership viva.
- **Cross-tenant** → `multi.v2` con activa `Colegio X` NO ve cursos de `Nocturna Demo` aunque también tenga membership allí.
- **Capability denegada** → un teacher no puede llamar a `PATCH /api/institution/users/[id]` (`users.manage`); respuesta `403 CAPABILITY_DENIED`.
- **Registro público sin token** → crea profile sin memberships; login posterior da `MEMBERSHIP_REQUIRED`.
- **Registro público con token de teacher invite** → crea profile + membership `teacher active` en el tenant del invite.
- **Registro público con token de student invite** → crea profile + membership `student active` + `enrollment`.
- **Invite reusado** → 409.
- **Invite expirado / revocado** → 403.
- **Bump session_version** por admin → JWT del user objetivo se invalida en la siguiente request.

---

**Fin del plan.**

**No integrar nada aún.** Codex debe validar con el usuario cada fase antes de avanzar.
