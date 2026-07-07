# Test Credentials
# Agent writes here when creating/modifying auth credentials (admin accounts, test users).
# Testing agent reads this before auth tests. Fork/continuation agents read on startup.

## Seed accounts (password: `Nocturna2025!`)

| Rol       | Email                      | Password         |
|-----------|----------------------------|------------------|
| admin     | admin@nocturna.test        | Nocturna2025!    |
| teacher   | teacher@nocturna.test      | Nocturna2025!    |
| student   | student@nocturna.test      | Nocturna2025!    |

Re-seed idempotente: `yarn tsx scripts/seed.ts`
