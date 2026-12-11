// typescript-eslint is not a dependency yet, so types are stripped first and ESLint core rules run on the result.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import { Linter } from 'eslint';

const walk = d => readdirSync(d, { withFileTypes: true }).flatMap(e => ['node_modules', 'dist', '.data'].includes(e.name) ? [] : e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]);
const files = ['apps', 'packages', 'scripts', 'tests'].flatMap(walk).filter(f => /\.(tsx?|mjs)$/.test(f) && !f.endsWith('.d.ts'));
const names = 'process console Buffer URL URLSearchParams fetch window document location FormData Blob Event setTimeout confirm structuredClone'.split(' ');
const rules = Object.fromEntries('no-undef no-unreachable no-dupe-keys no-dupe-args no-duplicate-case no-const-assign no-self-assign no-constant-condition no-cond-assign no-debugger no-empty no-var use-isnan valid-typeof no-fallthrough eqeqeq no-eval'.split(' ').map(r => [r, 'error']));
let problems = 0;
for (const file of files) {
  let code = readFileSync(file, 'utf8');
  if (!file.endsWith('.mjs')) code = ts.transpileModule(code, { fileName: file, compilerOptions: { target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  for (const m of new Linter().verify(code, { languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: Object.fromEntries(names.map(n => [n, 'readonly'])) }, rules })) {
    problems++; console.log(`${file}:${m.line} ${m.ruleId} ${m.message}`);
  }
}
console.log(`lint: ${files.length} files, ${problems} problem(s)`);
process.exit(problems ? 1 : 0);
