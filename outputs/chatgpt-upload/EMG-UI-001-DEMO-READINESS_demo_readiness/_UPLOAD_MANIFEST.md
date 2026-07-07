# Upload Manifest — EMG-UI-001-DEMO-READINESS

STATUS: READY_FOR_CHATGPT_UPLOAD

## Archivos incluidos

| Archivo | Propósito |
|---|---|
| `EMG-UI-001-DEMO-READINESS_REPORT.md` | Reporte operativo completo del batch (idéntico al de `outputs/`) |
| `screenshots/01_landing.png` | Landing pública `/` con copy académico, feature cards renombradas, glow decorativo |
| `screenshots/02_login.png` | `/login` con logo único centrado y card limpio sobre glow suave |
| `screenshots/03_signup.png` | `/signup` con formulario 2 columnas, sin logo duplicado |
| `screenshots/04_auth_pending.png` | `/auth/pending` con copy "todavía no formás parte" |
| `screenshots/05_auth_register.png` | `/auth/register` con tabs de rol (Estudiante/Profesor) y token opcional |
| `_UPLOAD_MANIFEST.md` | Este archivo |

## Seguridad

- No secrets incluidos.
- No `.env*` incluidos.
- No tokens incluidos.
- No passwords incluidos.
- No producción.
- No SQL ejecutado.
- No migraciones ejecutadas.
- No merge.
- No push a main.
- No Auth modificado.
- No middleware modificado.
- No RLS modificado.

## Instrucción

Subir todo el contenido de esta carpeta a ChatGPT para revisión.

## Contexto para ChatGPT

- **Batch:** EMG-UI-001-DEMO-READINESS
- **Rama:** `emergent/emg-ui-001-demo-readiness` (10 archivos modificados, +195 / -182 líneas).
- **Tipo:** UI/UX visual. **NO** toca Auth, middleware, RLS, Supabase, migraciones, permisos, rutas protegidas, ni active membership.
- **Validaciones:** typecheck ✅ · lint ✅ · build (28.59 s) ✅ · tests unit (44/44) ✅.
- **Rutas V2 solicitadas** (`/auth/v2-session`, `/v2/dashboard`) **NO existen** en el repo actual — se reporta y se remite a Codex (fase 5.2 del plan de integración).
- **Requiere revisión de Codex:** **SÍ** (por protocolo permanente: todo cambio de Emergent va a Codex antes del merge). Codex retiene además las tareas V2 estructurales.
- **Recomendación:** enviar a Codex para auditoría; sin merge hasta aprobación humana explícita.
