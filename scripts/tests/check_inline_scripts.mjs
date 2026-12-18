// Syntax check for every inline <script> in the site's pages (no browser needed).
// Run from the repo root: node scripts/tests/check_inline_scripts.mjs
import { readdirSync, readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = 'viewer/public';
const dir = mkdtempSync(join(tmpdir(), 'inline-'));
let checked = 0, failed = 0;
for (const page of readdirSync(root).filter(f => f.endsWith('.html')).sort()) {
  const html = readFileSync(join(root, page), 'utf8');
  const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  let m, n = 0;
  while ((m = re.exec(html))) {
    const attrs = m[1], code = m[2];
    if (/\bsrc\s*=/.test(attrs) || !code.trim()) continue;
    const type = (attrs.match(/\btype\s*=\s*["']?([^"'\s>]+)/i) || [])[1] || 'text/javascript';
    if (!/^(module|text\/javascript|application\/javascript)$/i.test(type)) continue;   // JSON, import maps, shaders
    const file = join(dir, `${page}.${++n}.${/^module$/i.test(type) ? 'mjs' : 'cjs'}`);
    writeFileSync(file, code);
    checked++;
    try { execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' }); }
    catch (e) { failed++; console.error(`FAIL ${page} script ${n}\n${String(e.stderr).split('\n').slice(0, 6).join('\n')}`); }
  }
}
rmSync(dir, { recursive: true, force: true });
console.log(`${checked} inline scripts checked, ${failed} failed`);
process.exit(failed || !checked ? 1 : 0);
