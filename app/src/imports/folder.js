// Talks to the import folders on this computer (see ../../server/importFolder.js). Nothing here goes to the internet.
async function call(path, body) {
  const response = await fetch(`__workspace/${path}`, {
    method: body ? 'POST' : 'GET',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json', 'X-Orvane-Workspace': '1' },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const answer = await response.json();
  if (!response.ok) throw new Error(answer.error || 'The import folders couldn’t be reached.');
  return answer;
}

/** { ready, path, files: [{ folder, name, size, modified, tooBig }], other }, or null when the folders can't be reached. */
export const listFolder = () => call('imports').catch(() => null);
export const createFolders = () => call('imports-folders', {});
export const readWaiting = ({ folder, name }) => call(`import-file?${new URLSearchParams({ folder, name })}`);
export const fileDone = (file, { added, updated, left }) => call('import-done', { folder: file.folder, name: file.name, modified: file.modified, added, updated, left });
