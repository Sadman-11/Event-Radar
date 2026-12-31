'use client';

import { useState } from 'react';
import { addCity, renameCity } from '@/app/admin-city-actions';
import { ActionForm } from '@/components/account/action-form';
import { Button } from '@/components/ds/button';
import { Field } from '@/components/ds/field';
import { Sheet } from '@/components/ds/sheet';

const messages = {
  done: 'Saved.',
  taken: 'There is a city at this address already.',
  reserved: 'A built-in city or a page of the site has this address.',
  bad: 'Check the address and both names. The address takes small English letters and hyphens.',
  missing: 'That city is not there any more.',
  failed: 'That did not work. Please try again.',
};

function Names({ id, english, bangla }: { id: string; english?: string; bangla?: string }) {
  return (
    <>
      <Field id={`${id}-english`} name="english" label="Name in English" defaultValue={english} maxLength={40} required autoComplete="off" />
      <Field id={`${id}-bangla`} name="bangla" label="Name in Bangla" lang="bn" defaultValue={bangla} maxLength={40} required autoComplete="off" />
    </>
  );
}

export function AddCity() {
  return (
    <ActionForm action={addCity} submit="Add city" messages={messages} className="grid max-w-[520px] gap-4">
      <Field id="new-city" name="city" label="Address" hint="The end of its page’s link, such as cumilla. It cannot be changed later." maxLength={40} required autoComplete="off" autoCapitalize="none" />
      <Names id="new" />
    </ActionForm>
  );
}

export function RenameCity({ slug, english, bangla }: { slug: string; english: string; bangla: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="line" size="sm" onClick={() => setOpen(true)} aria-label={`Rename ${english}`}>Rename</Button>
      <Sheet open={open} onClose={() => setOpen(false)} title={`Rename ${english}`} closeLabel="Close">
        <ActionForm action={renameCity} submit="Save names" messages={messages} hidden={{ city: slug }}>
          <Names id={slug} english={english} bangla={bangla} />
        </ActionForm>
      </Sheet>
    </>
  );
}
