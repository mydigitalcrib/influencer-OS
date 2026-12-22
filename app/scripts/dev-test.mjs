// Runs the workspace on http://localhost:5211 with made-up creators, in a temporary folder.
// The demonstration's own data (workspace-data/) is never opened. Usage: npm run dev:test
//   --keep   keep the test data from last time
//   --empty  start like a first visit: the made-up workspace is added
//   --v1     start with data saved by the version before the Prompt Library (the default), to check the update
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = new Set(process.argv.slice(2));
const folder = join(tmpdir(), 'influencer-os-test-data');
process.env.CRIB_DATA_DIR = folder; // read by server/workspaceFile.js

if (!args.has('--keep')) {
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  if (!args.has('--empty')) {
    const { sampleCreators } = await import('../src/data.js');
    const { sampleEvents } = await import('../src/calendar.js');
    const workspace = { creators: sampleCreators(), templates: [], events: sampleEvents() };
    const savedAt = new Date().toISOString();
    writeFileSync(join(folder, 'workspace.json'), JSON.stringify({ app: 'influencer-os', format: 'browser-storage', version: 1, savedAt, data: { 'my-digital-crib-os:v1': JSON.stringify(workspace) } }, null, 2));
  }
}

const { createServer } = await import('vite');
const server = await createServer({
  root: fileURLToPath(new URL('..', import.meta.url)),
  cacheDir: 'node_modules/.vite-test', // apart from the real one, so both can run at once
  server: { port: 5211, strictPort: true },
});
await server.listen();
console.log(`Test workspace (made-up data in ${folder})`);
server.printUrls();
