/** Where the browser comes back to after Google or the link in the email. */
export const RETURN_TO = 'app.eventradar.mobile://signed-in';

export type SignInReturn = { kind: 'code'; code: string } | { kind: 'cancelled' } | { kind: 'refused' };

/**
 * Reads the address the browser came back with, or null when it is not about signing in. Any app or
 * page can open such an address. That is harmless: a code only works together with the secret this
 * phone made when the person asked to sign in, so nobody can be signed in to a stranger's account.
 */
export function readReturn(address: string): SignInReturn | null {
  let url: URL;
  try {
    url = new URL(address);
  } catch {
    return null;
  }
  const native = address === RETURN_TO || /^app\.eventradar\.mobile:\/\/signed-in\/?[?#]/i.test(address);
  if (!native && !url.searchParams.has('signed-in')) return null;
  const hash = new URLSearchParams(url.hash.slice(1));
  const get = (name: string) => url.searchParams.get(name) ?? hash.get(name);
  const code = get('code');
  if (code) return { kind: 'code', code };
  // "access_denied" alone means the person pressed Cancel. An old email link says so as well, with a reason.
  if (get('error') === 'access_denied' && !get('error_code')) return { kind: 'cancelled' };
  return { kind: 'refused' };
}
