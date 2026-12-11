import { build } from 'esbuild';
import { compile } from 'tailwindcss';
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)), out = join(here, 'dist');
const require = createRequire(import.meta.url);
mkdirSync(out, { recursive: true });
await build({ entryPoints: [join(here, 'src/main.tsx')], bundle: true, minify: true, format: 'esm', jsx: 'automatic', outfile: join(out, 'app.js'), define: { 'process.env.NODE_ENV': '"production"' }, nodePaths: [resolve(here, '../../node_modules')], logLevel: 'warning' });

const source = readdirSync(join(here, 'src'), { recursive: true, encoding: 'utf8' }).filter(f => f.endsWith('.tsx')).map(f => readFileSync(join(here, 'src', f), 'utf8')).join('\n');
const candidates = [...new Set(source.split(/[\s"'`{}<>=;]+/))];
const css = await compile(readFileSync(join(here, 'src/styles.css'), 'utf8'), {
  base: here,
  loadStylesheet: async (id: string) => { const path = require.resolve(id === 'tailwindcss' ? 'tailwindcss/index.css' : id); return { path, base: dirname(path), content: readFileSync(path, 'utf8') }; },
});
writeFileSync(join(out, 'app.css'), css.build(candidates));
copyFileSync(join(here, 'index.html'), join(out, 'index.html'));
console.log('web build complete');
