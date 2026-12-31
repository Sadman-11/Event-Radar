'use client';

import { useState, useTransition } from 'react';
import { followHost } from '@/app/follow-actions';
import { useSignIn } from '@/components/account/use-sign-in';
import { Button } from '@/components/ds/button';
import { CheckCircleIcon } from '@/components/ds/icons';
import { Notice } from '@/components/ds/notice';

interface Props {
  hostId: string;
  following: boolean;
  t: { follow: string; following: string; followFailed: string };
}

export function FollowButton({ hostId, following: initial, t }: Props) {
  const [following, setFollowing] = useState(initial);
  const [failed, setFailed] = useState(false);
  const [busy, startSaving] = useTransition();
  const goToSignIn = useSignIn();

  const toggle = () => {
    setFailed(false);
    startSaving(async () => {
      const result = await followHost(hostId, !following).catch(() => 'failed' as const);
      if (result === 'signIn') goToSignIn();
      else if (result === 'failed') setFailed(true);
      else setFollowing(result === 'on');
    });
  };

  return (
    <div className="grid justify-items-start gap-3">
      <Button size="lg" variant={following ? 'primary' : 'brand'} aria-busy={busy} onClick={busy ? undefined : toggle}>
        {following && <CheckCircleIcon size={22} weight="fill" aria-hidden />}
        {following ? t.following : t.follow}
      </Button>
      <div aria-live="polite">{failed && <Notice kind="error" title={t.followFailed} />}</div>
    </div>
  );
}
