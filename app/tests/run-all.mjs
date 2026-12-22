// Runs every *.test.mjs file in this folder, a few at a time. Usage: npm test
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('.', import.meta.url));
const files = readdirSync(dir).filter((name) => name.endsWith('.test.mjs')).sort();
const results = new Map();

const run = (file) =>
  new Promise((resolve) => {
    const child = spawn(process.execPath, [file], { cwd: dir });
    let [out, err] = ['', ''];
    child.stdout.setEncoding('utf8').on('data', (text) => (out += text));
    child.stderr.setEncoding('utf8').on('data', (text) => (err += text));
    child.on('error', (error) => resolve({ status: 1, out, err: String(error) }));
    child.on('close', (status) => resolve({ status, out, err }));
  });

const waiting = [...files];
const worker = async () => {
  for (let file = waiting.shift(); file; file = waiting.shift()) results.set(file, await run(file));
};
await Promise.all(Array.from({ length: Math.min(4, availableParallelism(), files.length) }, worker));

let failed = 0;
for (const file of files) {
  const { status, out, err } = results.get(file);
  if (status === 0) console.log(`✓ ${file} (${(out.match(/^PASS/gm) || []).length} checks)`);
  else {
    failed++;
    console.log(`✗ ${file}`);
    (out.match(/^FAIL.*(?:\n {3}.*)*/gm) || []).forEach((line) => console.log(`  ${line}`));
    if (err) console.log(err);
  }
}
console.log(failed ? `\n${failed} of ${files.length} files failed` : `\nAll ${files.length} files passed`);
process.exit(failed ? 1 : 0);
