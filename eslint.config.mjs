import next from 'eslint-config-next/core-web-vitals';

const config = [
  ...next,
  {
    // Old pages and helpers that Phases 3 to 6 replace. Remove each line with its file.
    ignores: ['src/app/(legacy)/**', 'src/app/api/**', 'src/components/ui/**', 'src/lib/data/**', 'src/lib/dedup/**', 'src/lib/redis/**', 'src/lib/supabase/**', 'src/lib/utils/**', 'mobile/**', '.agents/**', '.next/**'],
  },
];

export default config;
