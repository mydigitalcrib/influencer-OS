// The import folders next to this app: files that ChatGPT, Claude or Codex leave for the workspace.
//   automation-inbox/<kind of file>/   files waiting to be looked at
//   processed/<kind of file>/          files already imported, moved here with the date (never deleted)
//   automation-logs/imports.log        one line per import: when, what kind and how many. No names or content.
// Only these folders are ever looked at. Files are only read as text, never run, and only small text files are listed.
import fs from 'node:fs';
import path from 'node:path';

export const FOLDERS = ['creator-discovery', 'brand-research', 'apollo-contacts', 'gmail-updates', 'deal-updates', 'campaign-updates', 'analytics', 'trend-reports'];
const EXTENSIONS = new Set(['.csv', '.tsv', '.json', '.md', '.markdown', '.txt', '.yaml', '.yml']);
const MAX_FILE = 5 * 1024 * 1024;
const MAX_LISTED = 200;

/** A real folder: not a link to somewhere else. */
function isFolder(target) {
  try {
    return fs.lstatSync(target).isDirectory();
  } catch {
    return false;
  }
}
const problem = (message, status = 400) => Object.assign(new Error(message), { status });

export function importFolder(base) {
  const inbox = path.join(base, 'automation-inbox');
  const processed = path.join(base, 'processed');
  const logs = path.join(base, 'automation-logs');
  const ready = () => isFolder(inbox);

  /** The full path of one waiting file, or an error. The name can't lead anywhere else. */
  function fileAt(folder, name) {
    if (!FOLDERS.includes(folder) || typeof name !== 'string' || !name || name !== path.basename(name) || /[\\/:\0]/.test(name) || name.startsWith('.')) throw problem('That file isn’t in the import folders.', 404);
    const dir = path.join(inbox, folder);
    const target = path.join(dir, name);
    if (!ready() || !isFolder(dir) || !EXTENSIONS.has(path.extname(name).toLowerCase())) throw problem('That file isn’t in the import folders.', 404);
    let stat;
    try {
      stat = fs.lstatSync(target);
    } catch {
      throw problem('That file isn’t there any more.', 404);
    }
    if (!stat.isFile()) throw problem('That isn’t a file that can be imported.', 404); // also refuses links
    return { target, stat };
  }

  return {
    /** What's waiting. Creates nothing. */
    list() {
      const files = [];
      let other = 0;
      for (const folder of ready() ? FOLDERS : []) {
        const dir = path.join(inbox, folder);
        if (!isFolder(dir)) continue;
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          if (entry.name.startsWith('.') || /^(desktop\.ini|thumbs\.db)$/i.test(entry.name)) continue;
          if (!entry.isFile() || !EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
            other++;
            continue;
          }
          const { size, mtimeMs } = fs.statSync(path.join(dir, entry.name));
          files.push({ folder, name: entry.name, size, modified: Math.round(mtimeMs), tooBig: size > MAX_FILE });
        }
      }
      files.sort((a, b) => b.modified - a.modified);
      return { ready: ready(), path: inbox, processed, files: files.slice(0, MAX_LISTED), other };
    },

    /** Makes the folders. Only when Isabelle asks for it. */
    create() {
      for (const folder of FOLDERS) fs.mkdirSync(path.join(inbox, folder), { recursive: true });
      return this.list();
    },

    read(folder, name) {
      const { target, stat } = fileAt(folder, name);
      if (stat.size > MAX_FILE) throw problem('This file is too big (over 5 MB). Split it and import the parts.', 413);
      return { folder, name, size: stat.size, modified: Math.round(stat.mtimeMs), text: fs.readFileSync(target, 'utf8') };
    },

    /** Moves an imported file out of the way. If it changed since it was read, it stays. */
    finish({ folder, name, modified, added = 0, updated = 0, left = 0 }) {
      const { target, stat } = fileAt(folder, name);
      if (Math.round(stat.mtimeMs) !== modified) throw problem('The file changed since it was opened, so it stays in the folder.', 409);
      const dir = path.join(processed, folder);
      fs.mkdirSync(dir, { recursive: true });
      const now = new Date().toISOString();
      const { name: stem, ext } = path.parse(name);
      let to;
      for (let n = 1; ; n++) {
        to = path.join(dir, `${now.slice(0, 10)} ${stem}${n > 1 ? ` (${n})` : ''}${ext}`);
        if (!fs.existsSync(to)) break;
      }
      fs.renameSync(target, to);
      const number = (value) => Math.max(0, Math.round(Number(value)) || 0);
      fs.mkdirSync(logs, { recursive: true });
      fs.appendFileSync(path.join(logs, 'imports.log'), `${now} | ${folder} | ${number(added)} added, ${number(updated)} updated, ${number(left)} not imported\n`);
      return { movedTo: to };
    },
  };
}
