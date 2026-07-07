import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

describe('Auth V2 session panel', () => {
  const source = readFileSync(
    join(process.cwd(), 'components', 'auth', 'v2-session-panel.tsx'),
    'utf8'
  );

  it('offers a clear dashboard continuation CTA for active V2 sessions', () => {
    expect(source).toContain('Continuar al dashboard');
    expect(source).toContain("router.push('/v2/dashboard')");
  });
});
