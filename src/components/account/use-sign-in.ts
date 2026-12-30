import { useRouter } from 'next/navigation';

/** Sends a visitor to sign in, and back to the page they were on. */
export function useSignIn(): () => void {
  const router = useRouter();
  return () => {
    const { pathname, search } = window.location;
    const prefix = pathname === '/bn' || pathname.startsWith('/bn/') ? '/bn' : '';
    router.push(`${prefix}/sign-in?${new URLSearchParams({ next: pathname + search })}`);
  };
}
