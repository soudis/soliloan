/**
 * `server-only` throws outside the Next server bundle. App commands run under tsx,
 * so this hook loads an empty module instead. Registered before `scripts/app.ts`.
 */
import { registerHooks } from 'node:module';

const emptyUrl = new URL('./server-only-empty.mjs', import.meta.url).href;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'server-only') {
      return {
        url: emptyUrl,
        shortCircuit: true,
      };
    }
    return nextResolve(specifier, context);
  },
});
