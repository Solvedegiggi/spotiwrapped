import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Copy, Download, Share2, Sparkles, X } from 'lucide-react';
import {
  buildCardFilename,
  canShareFiles,
  copyCanvasToClipboard,
  downloadCanvasPng,
  shareCanvasNative,
} from '../../export/exportActions';
import { useI18n } from '../../i18n/useI18n';
import type { ProcessedData } from '../../types/spotify';
import type {
  CardFormatId,
  CardTemplateId,
  CardThemeId,
  StudioConfig,
} from '../../types/studio';
import { BrandedSelect } from '../common/BrandedSelect';
import { CardPreviewCanvas } from './CardPreviewCanvas';
import { CoverTintSwatches } from './CoverTintSwatches';

let cachedSupportsDisplayTransition: boolean | undefined;

function canTransitionDisplay(): boolean {
  if (cachedSupportsDisplayTransition !== undefined) return cachedSupportsDisplayTransition;
  if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
    return false;
  }
  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = 'none';
  cachedSupportsDisplayTransition = getComputedStyle(probe).display === 'block';
  probe.remove();
  return cachedSupportsDisplayTransition;
}

function supportsTopLayerExit(): boolean {
  return Boolean(window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay());
}

async function closeTopLayerDialog(dialog: HTMLDialogElement): Promise<void> {
  if (!dialog.open) return;
  if (!supportsTopLayerExit()) {
    dialog.setAttribute('data-closing', '');
    const animations = dialog.getAnimations({ subtree: true });
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise<void>((r) => setTimeout(r, 800)),
      ]);
    }
    if (!dialog.hasAttribute('data-closing')) return;
    dialog.removeAttribute('data-closing');
  }
  dialog.close();
}

interface QuickShareDialogProps {
  open: boolean;
  data: ProcessedData;
  userName: string;
  config: StudioConfig;
  onConfigChange: (patch: Partial<StudioConfig>) => void;
  onClose: () => void;
  onOpenFullStudio: () => void;
  onNotify: (text: string, tone?: 'success' | 'error') => void;
}

export function QuickShareDialog({
  open,
  data,
  userName,
  config,
  onConfigChange,
  onClose,
  onOpenFullStudio,
  onNotify,
}: QuickShareDialogProps) {
  const { t } = useI18n();
  const headingId = useId();
  const yearSelectId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [coverPalette, setCoverPalette] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const availableYears = useMemo(
    () => Object.keys(data.years).sort((a, b) => Number(b) - Number(a)),
    [data.years]
  );

  const requestClose = useCallback(() => {
    const dlg = dialogRef.current;
    if (!dlg || !dlg.open) {
      onClose();
      return;
    }
    void closeTopLayerDialog(dlg);
  }, [onClose]);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (open && !dlg.open) {
      dlg.removeAttribute('data-closing');
      dlg.showModal();
    } else if (!open && dlg.open) {
      void closeTopLayerDialog(dlg);
    }
  }, [open]);

  // Native cancel, close, and Safari closedby="any" pointer fallback
  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;

    const handleCancel = (e: Event) => {
      e.preventDefault();
      requestClose();
    };

    const handleClose = () => {
      dlg.returnValue = '';
      onClose();
    };

    dlg.addEventListener('cancel', handleCancel);
    dlg.addEventListener('close', handleClose);

    let cleanupPointerFallback: (() => void) | undefined;
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const outside = (e: PointerEvent) => {
        const r = dlg.getBoundingClientRect();
        return (
          e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
        );
      };
      let pressedOutside = false;
      const onDown = (e: PointerEvent) => {
        pressedOutside = outside(e);
      };
      const onUp = (e: PointerEvent) => {
        if (pressedOutside && outside(e)) requestClose();
      };
      dlg.addEventListener('pointerdown', onDown);
      dlg.addEventListener('pointerup', onUp);
      cleanupPointerFallback = () => {
        dlg.removeEventListener('pointerdown', onDown);
        dlg.removeEventListener('pointerup', onUp);
      };
    }

    return () => {
      dlg.removeEventListener('cancel', handleCancel);
      dlg.removeEventListener('close', handleClose);
      cleanupPointerFallback?.();
    };
  }, [onClose, requestClose]);

  const handleDownload = async () => {
    const canvas = canvasRef.current;
    if (!canvas || busy) return;
    setBusy(true);
    try {
      await downloadCanvasPng(canvas, buildCardFilename(config));
      onNotify(t('toastPngDownloaded'), 'success');
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async () => {
    const canvas = canvasRef.current;
    if (!canvas || busy) return;
    setBusy(true);
    try {
      const ok = await copyCanvasToClipboard(canvas);
      onNotify(ok ? t('toastCopied') : t('toastCopyFailed'), ok ? 'success' : 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleShare = async () => {
    const canvas = canvasRef.current;
    if (!canvas || busy) return;
    setBusy(true);
    try {
      const ok = await shareCanvasNative(canvas, buildCardFilename(config), 'SpotiWrapped');
      if (!ok) onNotify(t('toastShareFailed'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const templates: Array<{ id: CardTemplateId; label: string }> = [
    { id: 'recap', label: t('templateRecap') },
    { id: 'spotlight', label: t('templateSpotlight') },
    { id: 'records', label: t('templateRecords') },
    { id: 'song', label: t('templateSong') },
    { id: 'rhythm', label: t('templateRhythm') },
  ];

  const formats: Array<{ id: CardFormatId; label: string }> = [
    { id: 'story', label: '9:16' },
    { id: 'portrait', label: '4:5' },
    { id: 'square', label: '1:1' },
  ];

  const themes: Array<{ id: CardThemeId; label: string }> = [
    { id: 'classic', label: t('themeClassic') },
    { id: 'emerald', label: t('themeEmerald') },
    { id: 'dynamic', label: t('themeDynamic') },
    { id: 'minimal', label: t('themeMinimal') },
  ];

  const showYearSelect =
    config.template === 'recap' ||
    config.template === 'spotlight' ||
    config.template === 'rhythm';

  return (
    <dialog
      ref={dialogRef}
      // Spread newly shipped closedby attribute cleanly in React 19
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={headingId}
      className="wrapped-dialog overflow-y-auto"
    >
      <div className="flex flex-col gap-5 p-5 sm:p-6">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] pb-3.5">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-5 w-5 text-accent" aria-hidden="true" />
            <h1 id={headingId} className="text-lg font-extrabold text-white">
              {t('quickShareTitle')}
            </h1>
          </div>
          <button
            type="button"
            autoFocus
            onClick={requestClose}
            aria-label={t('btnCloseDialog')}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-bg-tertiary text-white/75 transition hover:border-white/25 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        {open && (
          <div className="grid grid-cols-1 items-center gap-6 md:grid-cols-[1fr_320px]">
            <div className="flex items-center justify-center rounded-xl bg-bg-primary/60 p-3">
              <CardPreviewCanvas
                canvasRef={canvasRef}
                data={data}
                config={config}
                userName={userName}
                maxPreviewHeightClass="max-h-[58vh]"
                onCoverPaletteChange={setCoverPalette}
              />
            </div>

            <div className="flex flex-col gap-4">
              {/* Template */}
              <div>
                <div className="mb-1.5 text-[11px] font-bold tracking-wider text-white/55 uppercase">
                  {t('studioTemplateLabel')}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {templates.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onConfigChange({ template: item.id })}
                      className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition ${
                        config.template === item.id
                          ? 'border-accent bg-accent text-bg-primary'
                          : 'border-white/10 bg-bg-tertiary text-white/75 hover:text-white'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Format */}
              <div>
                <div className="mb-1.5 text-[11px] font-bold tracking-wider text-white/55 uppercase">
                  {t('studioFormatLabel')}
                </div>
                <div className="flex gap-1.5">
                  {formats.map((fmt) => (
                    <button
                      key={fmt.id}
                      type="button"
                      onClick={() => onConfigChange({ format: fmt.id })}
                      className={`flex-1 cursor-pointer rounded-lg border py-1.5 text-xs font-bold transition ${
                        config.format === fmt.id
                          ? 'border-accent bg-accent text-bg-primary'
                          : 'border-white/10 bg-bg-tertiary text-white/75 hover:text-white'
                      }`}
                    >
                      {fmt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Theme */}
              <div>
                <div className="mb-1.5 text-[11px] font-bold tracking-wider text-white/55 uppercase">
                  {t('studioThemeLabel')}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {themes.map((thm) => (
                    <button
                      key={thm.id}
                      type="button"
                      onClick={() => onConfigChange({ theme: thm.id })}
                      className={`cursor-pointer rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                        config.theme === thm.id
                          ? 'border-accent bg-accent/15 text-accent'
                          : 'border-white/10 bg-bg-tertiary text-white/70 hover:text-white'
                      }`}
                    >
                      {thm.label}
                    </button>
                  ))}
                </div>
                {config.theme === 'dynamic' && (
                  <div className="mt-2.5">
                    <CoverTintSwatches
                      colors={coverPalette}
                      config={config}
                      onChange={onConfigChange}
                      compact
                    />
                  </div>
                )}
              </div>

              {/* Year if relevant */}
              {showYearSelect && (
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={yearSelectId}
                    className="text-[11px] font-bold tracking-wider text-white/55 uppercase"
                  >
                    {t('studioPeriodLabel')}
                  </label>
                  <BrandedSelect
                    id={yearSelectId}
                    value={config.year}
                    onChange={(e) => onConfigChange({ year: e.target.value })}
                  >
                    <option value="all">{t('recapAllYears')}</option>
                    {availableYears.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </BrandedSelect>
                </div>
              )}

              {/* Actions */}
              <div className="flex flex-col gap-2 border-t border-white/[0.08] pt-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleDownload}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-accent px-4 py-2.5 text-sm font-bold text-bg-primary transition hover:bg-accent-hover disabled:opacity-60"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>{t('btnDownloadPng')}</span>
                </button>

                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleCopy}
                    className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-white/15 bg-bg-tertiary px-3 py-2 text-xs font-semibold text-white transition hover:bg-bg-hover disabled:opacity-60"
                  >
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('btnCopyImage')}</span>
                  </button>
                  {canShareFiles() && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleShare}
                      className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-white/15 bg-bg-tertiary px-3 py-2 text-xs font-semibold text-white transition hover:bg-bg-hover disabled:opacity-60"
                    >
                      <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t('btnShareImage')}</span>
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    requestClose();
                    onOpenFullStudio();
                  }}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full border border-accent/30 bg-accent/10 px-4 py-2 text-xs font-bold text-accent transition hover:bg-accent/20"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('btnOpenFullStudio')}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}
