/** Lets a test load files that import each other as `@/lib/x` or without an extension, the way Next.js does. */
import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';

const SRC = new URL('../src/', import.meta.url).href;

registerHooks({
  resolve(specifier, context, next) {
    const own = specifier.startsWith('@/') ? SRC + specifier.slice(2) : specifier.startsWith('@shared/') ? new URL('../shared/', SRC).href + specifier.slice(8) : /^\.\.?\//.test(specifier) && (context.parentURL?.startsWith(SRC) || context.parentURL?.startsWith(new URL('../shared/', SRC).href)) ? new URL(specifier, context.parentURL).href : null;
    const file = own && ['', '.ts', '/index.ts'].map((end) => own + end).find((url) => /\.\w+$/.test(url) && existsSync(fileURLToPath(url)));
    return next(file || specifier, context);
  },
});
