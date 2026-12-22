// Checks a file before it goes to the Import Center: are the columns and values right? Reads only that file. It never opens
// the workspace's data, changes nothing and prints no values, only line numbers and column names.
// Usage: npm run check-import -- <file> [kind]        Kinds: see `npm run check-import` without a file.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { basename } from 'node:path';
import { checkTable } from '../src/imports/plan.js';
import { MAX_FILE, readFile } from '../src/imports/read.js';
import { TYPES, guessType, typeById } from '../src/imports/types.js';

const [file, kind = ''] = process.argv.slice(2);
const stop = (message) => {
  console.log(message);
  process.exit(1);
};
if (!file) stop(`Usage: npm run check-import -- <file> [kind]\nKinds:\n${TYPES.map((t) => `  ${t.id.padEnd(18)} ${t.what}`).join('\n')}`);
if (!existsSync(file) || !statSync(file).isFile()) stop('That file doesn’t exist.');
if (statSync(file).size > MAX_FILE) stop('This file is too big (over 5 MB). Split it.');
if (kind && !TYPES.some((t) => t.id === kind)) stop(`Unknown kind. Use one of: ${TYPES.map((t) => t.id).join(', ')}`);

const table = readFile(basename(file), readFileSync(file, 'utf8'));
if (table.error) stop(`✗ ${table.error}`);
const type = typeById(kind || guessType(table).type);
if (!type) stop('✗ It isn’t clear what kind of file this is. Add the kind at the end of the command.');
const { problems, ignored } = checkTable(type, table);
console.log(`${type.id}: ${table.rows.length} ${table.rows.length === 1 ? 'row' : 'rows'}`);
if (table.warning) console.log(`! ${table.warning}`);
if (ignored.length) console.log(`! Columns that won’t be used: ${ignored.join(', ')}`);
problems.forEach((text) => console.log(`✗ ${text}`));
if (problems.length) process.exit(1);
console.log('✓ Ready for the Import Center, where Isabelle checks it before anything is saved.');
