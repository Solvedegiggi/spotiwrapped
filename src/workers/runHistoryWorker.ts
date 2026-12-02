import type { HistoryErrorCode, WorkerProgress } from '../types/app';
import type { ProcessedData } from '../types/spotify';
import type { HistoryWorkerResponse } from './historyWorker';

export class HistoryProcessingError extends Error {
  readonly code: HistoryErrorCode;

  constructor(code: HistoryErrorCode) {
    super(`History processing failed: ${code}`);
    this.code = code;
  }
}

export function processHistoryInWorker(
  files: File[],
  onProgress: (progress: WorkerProgress) => void
): Promise<{ data: ProcessedData; fileLabel: string }> {
  const { promise, resolve, reject } = Promise.withResolvers<{
    data: ProcessedData;
    fileLabel: string;
  }>();

  const worker = new Worker(new URL('./historyWorker.ts', import.meta.url), {
    type: 'module',
  });

  worker.addEventListener('message', (event: MessageEvent<HistoryWorkerResponse>) => {
    const msg = event.data;
    if (msg.type === 'progress') {
      onProgress(msg.progress);
    } else if (msg.type === 'success') {
      worker.terminate();
      resolve({ data: msg.data, fileLabel: msg.fileLabel });
    } else if (msg.type === 'error') {
      worker.terminate();
      reject(new HistoryProcessingError(msg.code));
    }
  });

  worker.addEventListener('error', (err) => {
    worker.terminate();
    reject(new Error(err.message || 'Worker error', { cause: err }));
  });

  worker.postMessage({ files });
  return promise;
}
