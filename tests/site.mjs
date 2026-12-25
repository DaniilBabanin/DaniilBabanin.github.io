import { fileURLToPath } from 'node:url';

// Which checkout to test, and where the local server listens.
export const siteRoot = process.env.SITE_ROOT ?? fileURLToPath(new URL('..', import.meta.url));
export const port = Number(process.env.PORT ?? 4173);
