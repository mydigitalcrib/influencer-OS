import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { workspaceFileStorage } from './server/workspaceFile.js';

// base './' keeps asset and guide links relative, so the built site works from any folder.
// workspaceFileStorage() saves the demonstration's data to workspace-data (next to this folder) while the app runs.
export default defineConfig({
  base: './',
  plugins: [react(), workspaceFileStorage()],
  // Going "back" in the browser must never show a copy of the app from before an update.
  server: { port: 5210, strictPort: true, headers: { 'Cache-Control': 'no-store' } },
});
