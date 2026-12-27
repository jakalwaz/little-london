import { build } from 'esbuild';
import { cpSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const at = (p) => fileURLToPath(new URL(p, import.meta.url));
mkdirSync(at('../site/fonts'), { recursive: true });
cpSync(at('../node_modules/@fontsource-variable/onest/files/onest-latin-wght-normal.woff2'), at('../site/fonts/onest.woff2'));
await build({ entryPoints: [at('../src/main.js')], outfile: at('../site/city.js'), bundle: true, minify: true, format: 'esm', target: 'es2023', legalComments: 'none' });
