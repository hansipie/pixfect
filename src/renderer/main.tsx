/** Renderer entry point: mounts the React app with the preload bridge and the processing worker. */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/global.css';
import { App } from './app/App';
import { WorkerClient } from './worker/client';

const worker = new Worker(new URL('./worker/processing.worker.ts', import.meta.url), {
  type: 'module',
});
const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <App bridge={window.pixfect} worker={new WorkerClient(worker)} />
    </StrictMode>,
  );
}
