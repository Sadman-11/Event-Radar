'use client';

import { useState } from 'react';
import { Button, buttonClass, chipClass } from '@/components/ds/button';
import { SlidersHorizontalIcon } from '@/components/ds/icons';
import { Sheet } from '@/components/ds/sheet';
import type { Messages } from '@/i18n';
import type { EventFilters } from '@/lib/events/types';

interface FilterSheetProps {
  action: string;
  filters: EventFilters;
  t: Messages['filters'];
  /** Slug to name. */
  cities: Record<string, string>;
  count: string;
}

type Option = [value: string, label: string];

function Group({ name, legend, options, value }: { name: string; legend: string; options: Option[]; value: string }) {
  return (
    <fieldset className="tear-x pt-4 pb-5">
      <legend className="float-left mb-2.5 w-full font-bold">{legend}</legend>
      <div className="clear-both flex flex-wrap gap-2">
        {options.map(([v, label]) => (
          <label key={v} className="cursor-pointer">
            <input type="radio" name={name} value={v} defaultChecked={value === v} className="peer sr-only" />
            <span className="inline-flex h-11 items-center rounded-full bg-sky px-4 font-semibold peer-checked:bg-ink peer-checked:text-on-ink peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-violet">
              {label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** A plain GET form inside a sheet, so filters live in the address bar and can be shared. */
export function FilterSheet({ action, filters, t, cities, count }: FilterSheetProps) {
  const [open, setOpen] = useState(false);
  const { online: _online, ...places } = cities;
  return (
    <>
      <button type="button" className={chipClass(false)} onClick={() => setOpen(true)} aria-haspopup="dialog">
        <SlidersHorizontalIcon size={20} weight="bold" aria-hidden />
        {t.open}
        {count && <span className="-mr-1.5 grid size-6 place-items-center rounded-full bg-violet text-[14px] leading-none text-white">{count}</span>}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={t.title} closeLabel={t.close}>
        <form action={action} method="get">
          {filters.category && <input type="hidden" name="category" value={filters.category} />}
          {filters.q && <input type="hidden" name="q" value={filters.q} />}
          {filters.sort && <input type="hidden" name="sort" value={filters.sort} />}
          <Group name="range" legend={t.date} value={filters.range ?? ''} options={[['', t.month], ['week', t.week], ['weekend', t.weekend], ['today', t.today]]} />
          <Group name="city" legend={t.city} value={filters.city ?? ''} options={[['', t.allCities], ...Object.entries(places)]} />
          <Group name="price" legend={t.price} value={filters.price ?? ''} options={[['', t.any], ['free', t.free], ['paid', t.paid]]} />
          <Group name="place" legend={t.place} value={filters.place ?? ''} options={[['', t.any], ['in-person', t.inPerson], ['online', t.online]]} />
          <div className="sticky bottom-0 -mx-1 flex gap-2.5 bg-paper px-1 pt-2">
            <Button type="submit" size="lg" variant="brand" className="flex-1">{t.apply}</Button>
            <a href={action} className={buttonClass({ variant: 'line', size: 'lg' })}>{t.reset}</a>
          </div>
        </form>
      </Sheet>
    </>
  );
}
