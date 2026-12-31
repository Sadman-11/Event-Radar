import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readReturn, RETURN_TO } from '../src/data/sign-in';

describe('coming back from the browser', () => {
  it('reads the code', () => {
    expect(readReturn(`${RETURN_TO}?code=abc-123`)).toEqual({ kind: 'code', code: 'abc-123' });
  });
  it('tells "Cancel" from an old link', () => {
    expect(readReturn(`${RETURN_TO}?error=access_denied&error_description=The+user+denied`)).toEqual({ kind: 'cancelled' });
    expect(readReturn(`${RETURN_TO}?error=access_denied&error_code=otp_expired`)).toEqual({ kind: 'refused' });
    expect(readReturn(`${RETURN_TO}#error=server_error&error_code=unexpected_failure`)).toEqual({ kind: 'refused' });
    expect(readReturn(RETURN_TO)).toEqual({ kind: 'refused' });
  });
  it('ignores every other address', () => {
    for (const address of ['', 'nonsense', 'https://example.com/?code=1', 'app.eventradar.mobile://other?code=1', 'app.eventradar.mobile://signed-in.example.com?code=1'])
      expect(readReturn(address)).toBeNull();
  });
  it('never takes a sign-in that needs no secret from this phone', () => {
    expect(readReturn(`${RETURN_TO}?token_hash=stranger&type=email`)).toEqual({ kind: 'refused' });
    expect(readReturn(`${RETURN_TO}#access_token=stranger&refresh_token=x`)).toEqual({ kind: 'refused' });
  });
});

const kept = vi.hoisted(() => new Map<string, string>());
const auth = vi.hoisted(() => ({
  exchangeCodeForSession: vi.fn(),
  getSession: vi.fn(),
  signOut: vi.fn(),
  onAuthStateChange: vi.fn(),
}));

vi.mock('../src/native/private-store', () => ({
  privateStore: {
    getItem: (key: string) => Promise.resolve(kept.get(key) ?? null),
    setItem: (key: string, value: string) => Promise.resolve(void kept.set(key, value)),
    removeItem: (key: string) => Promise.resolve(void kept.delete(key)),
  },
}));
vi.mock('../src/data/backend', () => {
  const rows: Record<string, unknown[]> = { profiles: [{ id: 'me', display_name: 'Nadia' }] };
  const from = (table: string) => {
    const query: Record<string, unknown> = { then: (done: (a: unknown) => void) => done({ data: rows[table] ?? [], error: null }) };
    for (const name of ['select', 'order', 'limit', 'not', 'in', 'gte', 'is', 'eq']) query[name] = () => query;
    return query;
  };
  return { connected: true, SITE: 'https://example.com', backend: () => Promise.resolve({ auth, from }) };
});

describe('the account on this phone', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    kept.clear();
    auth.exchangeCodeForSession.mockResolvedValue({ data: { user: { id: 'me', email: 'nadia@example.com' } }, error: null });
    auth.getSession.mockResolvedValue({ data: { session: {} }, error: null });
    auth.signOut.mockResolvedValue({ error: null });
  });
  const open = async () => await import('../src/ui/account');

  it('signs in with the code, once, although Android repeats the address', async () => {
    const { finishSignIn } = await open();
    await finishSignIn(`${RETURN_TO}?code=one`);
    await finishSignIn(`${RETURN_TO}?code=one`);
    expect(auth.exchangeCodeForSession).toHaveBeenCalledTimes(1);
    expect(JSON.parse(kept.get('me')!)).toEqual({ id: 'me', email: 'nadia@example.com' });
    expect(kept.has('team')).toBe(true);
  });
  it('stays signed out when the code is refused', async () => {
    auth.exchangeCodeForSession.mockResolvedValue({ data: {}, error: { name: 'AuthApiError' } });
    const { finishSignIn } = await open();
    await finishSignIn(`${RETURN_TO}?code=stranger`);
    expect(kept.has('me')).toBe(false);
  });
  it('forgets the session and the team when signing out, also without a connection', async () => {
    const { finishSignIn, signOut } = await open();
    await finishSignIn(`${RETURN_TO}?code=two`);
    kept.set('session', 'secret');
    auth.signOut.mockRejectedValue(new Error('offline'));
    await signOut();
    expect([...kept.keys()]).toEqual(['answered']);
  });
});
