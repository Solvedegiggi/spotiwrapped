import JSZip from 'jszip';
import type { HistoryErrorCode, WorkerProgress } from '../types/app';
import type { ProcessedData } from '../types/spotify';
import { normalizeStream, parseJsonText } from '../data/parser';
import { processRawData } from '../data/processor';

export interface HistoryWorkerRequest {
  files: File[];
}

export type HistoryWorkerResponse =
  | { type: 'progress'; progress: WorkerProgress }
  | { type: 'success'; data: ProcessedData; fileLabel: string }
  | { type: 'error'; code: HistoryErrorCode };

function postProgress(progress: WorkerProgress): void {
  self.postMessage({ type: 'progress', progress } satisfies HistoryWorkerResponse);
}

function postError(code: HistoryErrorCode): void {
  self.postMessage({ type: 'error', code } satisfies HistoryWorkerResponse);
}

function isPreferredHistoryFilename(fileName: string): boolean {
  const lower = fileName.toLowerCase();
  return (
    lower.includes('streaming_history_audio') ||
    lower.includes('streaminghistory') ||
    lower.includes('streaming_history_video') ||
    lower.includes('endsong')
  );
}

self.addEventListener('message', async (event: MessageEvent<HistoryWorkerRequest>) => {
  try {
    const inputFiles = event.data.files;
    if (!inputFiles || inputFiles.length === 0) {
      postError('invalidJson');
      return;
    }

    const zipFiles = inputFiles.filter((f) => f.name.toLowerCase().endsWith('.zip'));
    const jsonFiles = inputFiles.filter((f) => f.name.toLowerCase().endsWith('.json'));

    if (zipFiles.length === 0 && jsonFiles.length === 0) {
      postError('invalidJson');
      return;
    }

    const combinedStreams: unknown[] = [];

    // Process ZIP archive(s)
    for (let zIdx = 0; zIdx < zipFiles.length; zIdx++) {
      const zipFile = zipFiles[zIdx];
      postProgress({
        phase: 'extracting',
        percent: 8,
        currentFile: zipFile.name,
      });

      let zip: JSZip;
      try {
        const buffer = await zipFile.arrayBuffer();
        zip = await JSZip.loadAsync(buffer);
      } catch {
        postError('invalidZip');
        return;
      }

      const preferredEntries: JSZip.JSZipObject[] = [];
      const allJsonEntries: JSZip.JSZipObject[] = [];

      zip.forEach((relativePath, zipEntry) => {
        if (!zipEntry.dir && relativePath.toLowerCase().endsWith('.json')) {
          allJsonEntries.push(zipEntry);
          const baseName = relativePath.split('/').pop() ?? '';
          if (isPreferredHistoryFilename(baseName)) {
            preferredEntries.push(zipEntry);
          }
        }
      });

      const entriesToParse = preferredEntries.length > 0 ? preferredEntries : allJsonEntries;
      if (entriesToParse.length === 0) {
        if (jsonFiles.length === 0 && zipFiles.length === 1) {
          postError('noStreamsInZip');
          return;
        }
        continue;
      }

      for (let i = 0; i < entriesToParse.length; i++) {
        const entry = entriesToParse[i];
        const baseName = entry.name.split('/').pop() ?? entry.name;
        const pct = 12 + Math.round(((i + 1) / entriesToParse.length) * 60);
        postProgress({
          phase: 'parsing',
          percent: pct,
          currentFile: baseName,
          processedFiles: i + 1,
          totalFiles: entriesToParse.length,
          streamsFound: combinedStreams.length,
        });

        try {
          const text = await entry.async('string');
          const parsed = parseJsonText(text);
          if (parsed && parsed.length > 0 && parsed.some((item) => normalizeStream(item) !== null)) {
            for (let k = 0; k < parsed.length; k++) {
              combinedStreams.push(parsed[k]);
            }
          }
        } catch {
          // Skip unreadable JSON inside archive
        }
      }
    }

    // Process direct JSON files (supports single or multi-file drop)
    if (jsonFiles.length > 0) {
      // If user dropped an extracted folder, prefer history files if present, otherwise try all JSONs
      const preferredJson = jsonFiles.filter((f) => isPreferredHistoryFilename(f.name));
      const filesToParse = preferredJson.length > 0 ? preferredJson : jsonFiles;

      for (let i = 0; i < filesToParse.length; i++) {
        const file = filesToParse[i];
        const pct = 12 + Math.round(((i + 1) / filesToParse.length) * 60);
        postProgress({
          phase: 'parsing',
          percent: pct,
          currentFile: file.name,
          processedFiles: i + 1,
          totalFiles: filesToParse.length,
          streamsFound: combinedStreams.length,
        });

        try {
          const text = await file.text();
          const parsed = parseJsonText(text);
          if (parsed && parsed.length > 0 && parsed.some((item) => normalizeStream(item) !== null)) {
            for (let k = 0; k < parsed.length; k++) {
              combinedStreams.push(parsed[k]);
            }
          }
        } catch {
          // Skip unreadable file
        }
      }
    }

    if (combinedStreams.length === 0) {
      postError(zipFiles.length > 0 ? 'noStreamsInZip' : 'invalidJson');
      return;
    }

    postProgress({
      phase: 'aggregating',
      percent: 82,
      streamsFound: combinedStreams.length,
    });

    const processed = processRawData(combinedStreams);
    if ('error' in processed) {
      postError('emptyFile');
      return;
    }

    postProgress({
      phase: 'aggregating',
      percent: 100,
      streamsFound: processed.global.totalTracksListened,
    });

    const fileLabel =
      inputFiles.length === 1
        ? inputFiles[0].name
        : `${jsonFiles.length || inputFiles.length} files`;

    self.postMessage({
      type: 'success',
      data: processed,
      fileLabel,
    } satisfies HistoryWorkerResponse);
  } catch {
    postError('workerFailed');
  }
});
