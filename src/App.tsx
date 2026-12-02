import { useCallback, useEffect, useState } from 'react';
import { QuickShareDialog } from './components/studio/QuickShareDialog';
import { Toast, type ToastMessage } from './components/common/Toast';
import { DashboardHeader } from './components/dashboard/DashboardHeader';
import { DEFAULT_DISPLAY_LIMIT, DISPLAY_INCREMENT } from './components/dashboard/TracksTable';
import { ViewTabs } from './components/dashboard/ViewTabs';
import { GuideScreen } from './components/upload/GuideScreen';
import { LoadingOverlay } from './components/upload/LoadingOverlay';
import { UploadScreen } from './components/upload/UploadScreen';
import { ByYearView } from './components/views/ByYearView';
import { RecapView } from './components/views/RecapView';
import { SearchView } from './components/views/SearchView';
import { StatsView } from './components/views/StatsView';
import { StudioView } from './components/views/StudioView';
import { TotalView } from './components/views/TotalView';
import { I18nProvider, useI18n } from './i18n/useI18n';
import { clearArtworkCaches } from './services/artworkService';
import {
  deleteSessionById,
  listSavedSessions,
  loadSessionById,
  renameSessionById,
  saveSession,
} from './services/storageService';
import type {
  HistoryErrorCode,
  SavedSessionMeta,
  SearchFilter,
  SortColumn,
  SortConfig,
  ViewMode,
  WorkerProgress,
} from './types/app';
import type { ProcessedData } from './types/spotify';
import type { StudioConfig } from './types/studio';
import { HistoryProcessingError, processHistoryInWorker } from './workers/runHistoryWorker';

const DEFAULT_STUDIO_CONFIG: StudioConfig = {
  template: 'recap',
  format: 'story',
  theme: 'classic',
  coverTintIndex: 0,
  customTintColor: null,
  year: 'all',
  metric: 'plays',
  spotlightMode: 'track',
  selectedSongUri: null,
  showUserName: true,
  showWatermark: true,
};

function SpotiWrappedApp() {
  const { t } = useI18n();

  // Screen & Upload states
  const [screen, setScreen] = useState<'upload' | 'guide' | 'dashboard'>('upload');
  const [isLoading, setIsLoading] = useState(false);
  const [workerProgress, setWorkerProgress] = useState<WorkerProgress | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [userName, setUserName] = useState('');
  const [rememberLocally, setRememberLocally] = useState(true);
  const [savedSessions, setSavedSessions] = useState<SavedSessionMeta[]>([]);

  // Dashboard states
  const [processedData, setProcessedData] = useState<ProcessedData | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('byYear');
  const [previousViewMode, setPreviousViewMode] = useState<ViewMode | ''>('');
  const [sortConfigs, setSortConfigs] = useState<Record<string, SortConfig>>({});
  const [displayLimits, setDisplayLimits] = useState<Record<string, number>>({});
  const [expandedYears, setExpandedYears] = useState<Set<string>>(() => new Set());
  const [scrollToYear, setScrollToYear] = useState<string | null>(null);

  // Recap & Search states
  const [recapYear, setRecapYear] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFilter, setSearchFilter] = useState<SearchFilter>('all');
  const [expandedSearchKeys, setExpandedSearchKeys] = useState<Set<string>>(() => new Set());

  // Stats states
  const [selectedStatsSongUri, setSelectedStatsSongUri] = useState<string | null>(null);
  const [scrollToSongSection, setScrollToSongSection] = useState(false);

  // Wrapped Studio & QuickShare Dialog states
  const [studioConfig, setStudioConfig] = useState<StudioConfig>(DEFAULT_STUDIO_CONFIG);
  const [quickShareOpen, setQuickShareOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((text: string, tone: 'success' | 'error' = 'success') => {
    const id = Date.now();
    setToast({ id, text, tone });
    setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 3200);
  }, []);

  // Load saved IndexedDB metadata list on mount
  useEffect(() => {
    void listSavedSessions().then((list) => {
      setSavedSessions(list);
    });
  }, []);

  const initializeDashboardWithData = useCallback((data: ProcessedData, name: string) => {
    const yearKeys = Object.keys(data.years).sort((a, b) => Number(b) - Number(a));

    const initialSorts: Record<string, SortConfig> = {
      total: { column: 'timesListened', direction: 'desc' },
    };
    const initialLimits: Record<string, number> = {
      total: DEFAULT_DISPLAY_LIMIT,
    };
    yearKeys.forEach((y) => {
      initialSorts[y] = { column: 'timesListened', direction: 'desc' };
      initialLimits[y] = DEFAULT_DISPLAY_LIMIT;
    });

    setUserName(name);
    setProcessedData(data);
    setSortConfigs(initialSorts);
    setDisplayLimits(initialLimits);
    setExpandedYears(yearKeys.length > 0 ? new Set([yearKeys[0]]) : new Set());
    setViewMode('byYear');
    setPreviousViewMode('');
    setRecapYear('all');
    setSearchQuery('');
    setSearchFilter('all');
    setExpandedSearchKeys(new Set());
    setSelectedStatsSongUri(null);
    setStudioConfig({
      ...DEFAULT_STUDIO_CONFIG,
      year: yearKeys[0] ?? 'all',
      selectedSongUri: data.tracks[0]?.trackUri ?? null,
    });
    setScreen('dashboard');
  }, []);

  const errorTextFromCode = useCallback(
    (code: HistoryErrorCode): string => {
      switch (code) {
        case 'emptyFile':
          return t('errorEmptyFile');
        case 'invalidZip':
          return t('errorInvalidZip');
        case 'noStreamsInZip':
          return t('errorNoStreamsInZip');
        case 'workerFailed':
          return t('errorWorkerFailed');
        case 'invalidJson':
        default:
          return t('errorInvalidJson');
      }
    },
    [t]
  );

  const handleFilesSelected = async (files: File[]) => {
    setUploadError(null);
    setIsLoading(true);
    setWorkerProgress({ phase: 'reading', percent: 5 });

    try {
      const { data, fileLabel } = await processHistoryInWorker(files, setWorkerProgress);
      const trimmedName = userName.trim();
      initializeDashboardWithData(data, trimmedName);

      if (rememberLocally) {
        const yearKeys = Object.keys(data.years).sort((a, b) => Number(a) - Number(b));
        const yearRange =
          yearKeys.length > 1
            ? `${yearKeys[0]}–${yearKeys[yearKeys.length - 1]}`
            : (yearKeys[0] ?? '');
        const meta: Omit<SavedSessionMeta, 'id'> = {
          userName: trimmedName,
          fileLabel,
          savedAt: Date.now(),
          lastUpdateTs: data.global.lastUpdateTs,
          totalTracksListened: data.global.totalTracksListened,
          uniqueTracksListened: data.global.uniqueTracksListened,
          totalTimeMs: data.global.totalTimeMs,
          yearRange,
        };
        const saved = await saveSession(meta, data);
        if (saved) {
          setSavedSessions(await listSavedSessions());
        }
      }
    } catch (err) {
      if (err instanceof HistoryProcessingError) {
        setUploadError(errorTextFromCode(err.code));
      } else {
        setUploadError(t('errorInvalidJson'));
      }
    } finally {
      setIsLoading(false);
      setWorkerProgress(null);
    }
  };

  const handleResumeSaved = async (id: string) => {
    setIsLoading(true);
    setWorkerProgress({ phase: 'reading', percent: 60 });
    try {
      const loaded = await loadSessionById(id);
      if (loaded) {
        const typedName = userName.trim();
        let activeName = loaded.meta.userName;
        let shouldRefresh = loaded.backfilled;

        if (!activeName && typedName) {
          const renamed = await renameSessionById(id, typedName);
          if (renamed) {
            activeName = renamed.userName;
            shouldRefresh = true;
          }
        }

        if (shouldRefresh) {
          setSavedSessions(await listSavedSessions());
        }
        initializeDashboardWithData(loaded.data, activeName);
      } else {
        setSavedSessions(await listSavedSessions());
      }
    } finally {
      setIsLoading(false);
      setWorkerProgress(null);
    }
  };

  const handleRenameSaved = async (id: string, newName: string) => {
    const updated = await renameSessionById(id, newName);
    if (updated) {
      setSavedSessions((prev) =>
        prev.map((item) => (item.id === id ? updated : item))
      );
    }
  };

  const handleDeleteSaved = async (id: string) => {
    await deleteSessionById(id);
    setSavedSessions((prev) => prev.filter((item) => item.id !== id));
  };

  const handleChangeHistory = () => {
    clearArtworkCaches();
    setProcessedData(null);
    setUserName('');
    setQuickShareOpen(false);
    setScreen('upload');
  };

  const handleSort = (key: string, column: SortColumn) => {
    setSortConfigs((prev) => {
      const curr = prev[key] ?? { column: 'timesListened', direction: 'desc' };
      const nextDirection =
        curr.column === column
          ? curr.direction === 'asc'
            ? 'desc'
            : 'asc'
          : column === 'title' || column === 'album'
            ? 'asc'
            : 'desc';
      return {
        ...prev,
        [key]: { column, direction: nextDirection },
      };
    });
  };

  const handleShowMore = (key: string) => {
    setDisplayLimits((prev) => ({
      ...prev,
      [key]: (prev[key] ?? DEFAULT_DISPLAY_LIMIT) + DISPLAY_INCREMENT,
    }));
  };

  const handleToggleYear = (year: string) => {
    setExpandedYears((prev) => {
      const next = new Set(prev);
      if (next.has(year)) next.delete(year);
      else next.add(year);
      return next;
    });
  };

  const handleInspectTrackStats = (trackUri: string) => {
    setSelectedStatsSongUri(trackUri);
    setScrollToSongSection(true);
    setViewMode('stats');
  };

  const handleSelectView = (nextView: ViewMode) => {
    if (nextView === 'search' && viewMode !== 'search') {
      setPreviousViewMode(viewMode);
    } else if (nextView !== 'search' && viewMode === 'search') {
      setPreviousViewMode('');
    }
    setViewMode(nextView);
  };

  const handleToggleSearchKey = (key: string) => {
    setExpandedSearchKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleJumpToYearFromSearch = (year: string) => {
    setExpandedYears((prev) => new Set(prev).add(year));
    setViewMode('byYear');
    setScrollToYear(year);
  };

  const updateStudioConfig = useCallback((patch: Partial<StudioConfig>) => {
    setStudioConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const openQuickShareWith = useCallback((patch: Partial<StudioConfig>) => {
    setStudioConfig((prev) => ({ ...prev, ...patch }));
    setQuickShareOpen(true);
  }, []);

  return (
    <>
      {isLoading && <LoadingOverlay progress={workerProgress} />}

      {screen === 'upload' && (
        <UploadScreen
          userName={userName}
          onUserNameChange={setUserName}
          rememberLocally={rememberLocally}
          onRememberChange={setRememberLocally}
          savedSessions={savedSessions}
          onResumeSaved={handleResumeSaved}
          onRenameSaved={handleRenameSaved}
          onDeleteSaved={handleDeleteSaved}
          onFilesSelected={handleFilesSelected}
          onOpenGuide={() => {
            setScreen('guide');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          errorMessage={uploadError}
        />
      )}

      {screen === 'guide' && (
        <GuideScreen
          onBack={() => {
            setScreen('upload');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      )}

      {screen === 'dashboard' && processedData && (
        <div className="fade-in flex min-h-screen flex-col">
          <DashboardHeader
            userName={userName}
            globalStats={processedData.global}
            onChangeHistory={handleChangeHistory}
            onOpenQuickShare={() =>
              openQuickShareWith({
                template: 'recap',
                year: recapYear,
              })
            }
          />

          <ViewTabs activeView={viewMode} onSelectView={handleSelectView} />

          <main className="flex-1 px-4 pt-6 pb-12 sm:px-8">
            {viewMode === 'total' && (
              <TotalView
                data={processedData}
                sortConfig={sortConfigs.total ?? { column: 'timesListened', direction: 'desc' }}
                displayLimit={displayLimits.total ?? DEFAULT_DISPLAY_LIMIT}
                searchQuery={searchQuery}
                onBackToSearch={() => setViewMode('search')}
                onSort={(col) => handleSort('total', col)}
                onShowMore={() => handleShowMore('total')}
                onInspectTrackStats={handleInspectTrackStats}
              />
            )}

            {viewMode === 'byYear' && (
              <ByYearView
                data={processedData}
                expandedYears={expandedYears}
                scrollToYear={scrollToYear}
                onScrollHandled={() => setScrollToYear(null)}
                sortConfigs={sortConfigs}
                displayLimits={displayLimits}
                searchQuery={searchQuery}
                onBackToSearch={() => setViewMode('search')}
                onToggleYear={handleToggleYear}
                onSortYear={handleSort}
                onShowMoreYear={handleShowMore}
                onInspectTrackStats={handleInspectTrackStats}
                onOpenYearStory={(year) =>
                  openQuickShareWith({
                    template: 'recap',
                    year,
                    format: 'story',
                  })
                }
              />
            )}

            {viewMode === 'recap' && (
              <RecapView
                data={processedData}
                selectedYear={recapYear}
                onYearChange={setRecapYear}
                searchQuery={searchQuery}
                onBackToSearch={() => setViewMode('search')}
                onInspectTrackStats={handleInspectTrackStats}
                onOpenWrappedDialog={(year) =>
                  openQuickShareWith({
                    template: 'recap',
                    year,
                  })
                }
              />
            )}

            {viewMode === 'stats' && (
              <StatsView
                data={processedData}
                selectedSongUri={selectedStatsSongUri}
                scrollToSongSection={scrollToSongSection}
                onScrollToSongHandled={() => setScrollToSongSection(false)}
                onSelectSongUri={setSelectedStatsSongUri}
                onOpenRecordsCard={() =>
                  openQuickShareWith({
                    template: 'records',
                  })
                }
                onOpenSongCard={(uri) =>
                  openQuickShareWith({
                    template: 'song',
                    selectedSongUri: uri,
                  })
                }
              />
            )}

            {viewMode === 'search' && (
              <SearchView
                data={processedData}
                searchQuery={searchQuery}
                searchFilter={searchFilter}
                previousViewMode={previousViewMode}
                expandedKeys={expandedSearchKeys}
                onSearchQueryChange={setSearchQuery}
                onSearchFilterChange={setSearchFilter}
                onToggleExpandKey={handleToggleSearchKey}
                onBackToPreviousView={() => {
                  if (previousViewMode) {
                    setViewMode(previousViewMode);
                    setPreviousViewMode('');
                  }
                }}
                onJumpToYear={handleJumpToYearFromSearch}
                onInspectTrackStats={handleInspectTrackStats}
              />
            )}

            {viewMode === 'studio' && (
              <StudioView
                data={processedData}
                userName={userName}
                config={studioConfig}
                onConfigChange={updateStudioConfig}
                onNotify={showToast}
              />
            )}
          </main>

          <QuickShareDialog
            open={quickShareOpen}
            data={processedData}
            userName={userName}
            config={studioConfig}
            onConfigChange={updateStudioConfig}
            onClose={() => setQuickShareOpen(false)}
            onOpenFullStudio={() => setViewMode('studio')}
            onNotify={showToast}
          />
        </div>
      )}

      <Toast toast={toast} />
    </>
  );
}

export function App() {
  return (
    <I18nProvider>
      <SpotiWrappedApp />
    </I18nProvider>
  );
}

export default App;
