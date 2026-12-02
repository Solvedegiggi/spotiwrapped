import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  Check,
  Database,
  HelpCircle,
  History,
  Lock,
  Pencil,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { useI18n } from '../../i18n/useI18n';
import type { SavedSessionMeta } from '../../types/app';
import { formatDate, formatMinutes, formatNumber } from '../../utils/format';
import { LanguageToggle } from '../common/LanguageToggle';

interface UploadScreenProps {
  userName: string;
  onUserNameChange: (name: string) => void;
  rememberLocally: boolean;
  onRememberChange: (remember: boolean) => void;
  savedSessions: SavedSessionMeta[];
  onResumeSaved: (id: string) => void;
  onRenameSaved: (id: string, newName: string) => void;
  onDeleteSaved: (id: string) => void;
  onFilesSelected: (files: File[]) => void;
  onOpenGuide: () => void;
  errorMessage: string | null;
}

async function readEntryFiles(entry: FileSystemEntry): Promise<File[]> {
  if (entry.isFile) {
    return new Promise((resolve) => {
      (entry as FileSystemFileEntry).file(
        (file) => resolve([file]),
        () => resolve([])
      );
    });
  }
  if (entry.isDirectory) {
    const reader = (entry as FileSystemDirectoryEntry).createReader();
    const collected: File[] = [];
    const readBatch = (): Promise<FileSystemEntry[]> =>
      new Promise((resolve) => {
        reader.readEntries(
          (entries) => resolve(entries),
          () => resolve([])
        );
      });
    let batch = await readBatch();
    while (batch.length > 0) {
      for (const child of batch) {
        collected.push(...(await readEntryFiles(child)));
      }
      batch = await readBatch();
    }
    return collected;
  }
  return [];
}

async function extractDroppedFiles(dataTransfer: DataTransfer): Promise<File[]> {
  const items = dataTransfer.items;
  if (items && items.length > 0) {
    const entries: FileSystemEntry[] = [];
    for (let i = 0; i < items.length; i++) {
      const entry = items[i].webkitGetAsEntry?.();
      if (entry) entries.push(entry);
    }
    if (entries.length > 0) {
      const nested = await Promise.all(entries.map(readEntryFiles));
      const flat = nested.flat();
      if (flat.length > 0) return flat;
    }
  }
  return Array.from(dataTransfer.files);
}

export function UploadScreen({
  userName,
  onUserNameChange,
  rememberLocally,
  onRememberChange,
  savedSessions,
  onResumeSaved,
  onRenameSaved,
  onDeleteSaved,
  onFilesSelected,
  onOpenGuide,
  errorMessage,
}: UploadScreenProps) {
  const { t } = useI18n();
  const [isDragging, setIsDragging] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const commitRename = (id: string) => {
    onRenameSaved(id, draftName);
    setEditingId(null);
    setDraftName('');
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const files = await extractDroppedFiles(e.dataTransfer);
    if (files.length > 0) {
      onFilesSelected(files);
    }
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    if (files.length > 0) {
      onFilesSelected(files);
    }
    e.target.value = '';
  };

  return (
    <div className="ambient-screen flex min-h-screen items-center justify-center px-4 py-10">
      <div className="fade-in relative z-10 w-full max-w-[580px] rounded-2xl border border-white/10 bg-white/[0.03] p-6 shadow-[0_8px_40px_rgba(0,0,0,0.55),0_0_32px_rgba(29,185,84,0.12)] backdrop-blur-xl sm:p-10">
        <div className="mb-8 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-accent/15 text-accent">
              <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
                <path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z" />
              </svg>
            </span>
            <span className="text-lg font-bold tracking-tight text-white">Wrapped</span>
          </div>
          <LanguageToggle />
        </div>

        <h1 className="mb-2 text-2xl font-extrabold tracking-tight text-white sm:text-[2rem] sm:leading-tight">
          {t('uploadTitle')}
        </h1>
        <p className="text-sm leading-relaxed text-white/70">{t('uploadSubtitle')}</p>

        {/* Saved Histories List (IndexedDB) */}
        {savedSessions.length > 0 && (
          <div className="mt-5 rounded-xl border border-accent/35 bg-accent/10 p-4">
            <div className="mb-2.5 flex items-center justify-between gap-2 text-xs font-bold tracking-wider text-accent uppercase">
              <div className="flex items-center gap-2">
                <Database className="h-3.5 w-3.5" />
                <span>{t('savedHistoriesTitle')}</span>
              </div>
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-white/80 tabular-nums">
                {savedSessions.length}
              </span>
            </div>

            <div className="flex max-h-60 flex-col gap-2 overflow-y-auto pr-0.5">
              {savedSessions.map((session) => {
                const isEditing = editingId === session.id;
                return (
                  <div
                    key={session.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/10 bg-bg-secondary/80 px-3.5 py-2.5 transition hover:border-accent/40"
                  >
                    <div className="min-w-0 flex-1">
                      {isEditing ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            autoFocus
                            value={draftName}
                            onChange={(e) => setDraftName(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                commitRename(session.id);
                              } else if (e.key === 'Escape') {
                                e.preventDefault();
                                setEditingId(null);
                              }
                            }}
                            placeholder={t('namePlaceholder')}
                            aria-label={t('nameLabel')}
                            className="w-full min-w-0 rounded-md border border-accent/60 bg-bg-tertiary px-2.5 py-1 text-sm font-semibold text-white outline-none focus:ring-2 focus:ring-accent/30"
                          />
                          <button
                            type="button"
                            onClick={() => commitRename(session.id)}
                            aria-label={t('saveNameBtn')}
                            title={t('saveNameBtn')}
                            className="inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full bg-accent p-1.5 text-bg-primary transition hover:bg-accent-hover"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            aria-label={t('cancelBtn')}
                            title={t('cancelBtn')}
                            className="inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-white/5 p-1.5 text-white/70 transition hover:text-white"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-bold text-white">
                            {session.userName || session.fileLabel || t('defaultTitle')}
                          </span>
                          {session.yearRange && (
                            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-white/80">
                              {session.yearRange}
                            </span>
                          )}
                        </div>
                      )}
                      <div className="mt-0.5 text-xs text-white/70">
                        {formatNumber(session.totalTracksListened)} {t('recapPlays')} ·{' '}
                        {formatMinutes(session.totalTimeMs)} {t('recapMin')}
                      </div>
                      <div className="mt-0.5 text-[11px] font-medium text-accent/90">
                        {t('lastUpdate')}:{' '}
                        {formatDate(session.lastUpdateTs ?? session.savedAt)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onResumeSaved(session.id)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-xs font-bold text-bg-primary transition hover:bg-accent-hover"
                      >
                        <History className="h-3.5 w-3.5" />
                        <span>{t('openSavedBtn')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(session.id);
                          setDraftName(session.userName);
                        }}
                        aria-label={t('renameSessionBtn')}
                        title={t('renameSessionBtn')}
                        className="inline-flex cursor-pointer items-center justify-center rounded-full border border-white/10 bg-white/5 p-2 text-white/60 transition hover:border-accent/40 hover:bg-accent/15 hover:text-accent"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSaved(session.id)}
                        aria-label={t('deleteSessionBtn')}
                        title={t('deleteSessionBtn')}
                        className="inline-flex cursor-pointer items-center justify-center rounded-full border border-white/10 bg-white/5 p-2 text-white/60 transition hover:border-red-400/40 hover:bg-red-500/15 hover:text-red-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Name Input (placed before Drop Zone so each history gets its own name) */}
        <div className="mt-6 flex flex-col gap-2">
          <label
            htmlFor="user-display-alias"
            className="text-xs font-semibold tracking-wider text-white/70 uppercase"
          >
            {t('nameLabel')}
          </label>
          <input type="text" className="hidden" autoComplete="username" tabIndex={-1} />
          <input type="password" className="hidden" autoComplete="new-password" tabIndex={-1} />
          <input
            id="user-display-alias"
            type="search"
            autoComplete="one-time-code"
            value={userName}
            onChange={(e) => onUserNameChange(e.target.value)}
            placeholder={t('namePlaceholder')}
            className="w-full rounded-lg border border-white/10 bg-bg-tertiary px-4 py-3 text-sm text-white outline-none transition placeholder:text-white/35 focus:border-accent focus:ring-2 focus:ring-accent/25"
          />
        </div>

        {/* Drop Zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          className={`group relative my-5 cursor-pointer rounded-xl border-2 border-dashed px-6 py-10 text-center transition-all duration-200 ${
            isDragging
              ? 'scale-[1.01] border-accent bg-accent/15 shadow-[inset_0_0_30px_rgba(29,185,84,0.1)]'
              : 'border-white/15 bg-white/[0.04] hover:border-accent hover:bg-accent/10'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".json,.zip"
            multiple
            onChange={handleInputChange}
            className="hidden"
            aria-label={t('dropText')}
          />
          <div className="mb-3 flex justify-center">
            <UploadCloud
              className={`h-11 w-11 transition-all duration-200 ${
                isDragging
                  ? '-translate-y-1 text-accent'
                  : 'text-white/45 group-hover:-translate-y-1 group-hover:text-accent'
              }`}
            />
          </div>
          <p className="mb-1 text-[0.95rem] font-medium text-white/85">{t('dropText')}</p>
          <p className="text-xs text-white/50">{t('dropHint')}</p>
        </div>

        {/* Guide button */}
        <div className="-mt-1 mb-4 flex justify-center">
          <button
            type="button"
            onClick={onOpenGuide}
            className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-accent/25 bg-accent/[0.06] px-4 py-2 text-xs font-semibold text-accent transition hover:-translate-y-0.5 hover:border-accent hover:bg-accent/15 hover:text-accent-hover"
          >
            <HelpCircle className="h-4 w-4" />
            <span>{t('whereToFindData')}</span>
          </button>
        </div>

        {/* IndexedDB opt-in */}
        <label className="mt-4 flex cursor-pointer items-center gap-2.5 text-xs text-white/65 select-none">
          <input
            type="checkbox"
            checked={rememberLocally}
            onChange={(e) => onRememberChange(e.target.checked)}
            className="h-4 w-4 rounded border-white/20 bg-bg-tertiary accent-accent"
          />
          <span>{t('saveLocalToggle')}</span>
        </label>

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-500/35 bg-red-500/10 px-4 py-3 text-center text-sm text-red-300"
          >
            {errorMessage}
          </div>
        )}

        <div className="mt-6 flex items-center justify-center gap-1.5 border-t border-white/[0.06] pt-4 text-[11px] text-white/45">
          <Lock className="h-3 w-3 text-accent/80" />
          <span>{t('privacyNote')}</span>
        </div>
      </div>
    </div>
  );
}
