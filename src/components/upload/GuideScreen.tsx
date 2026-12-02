import { ChevronLeft, ExternalLink } from 'lucide-react';
import { useI18n } from '../../i18n/useI18n';
import { LanguageToggle } from '../common/LanguageToggle';

interface GuideScreenProps {
  onBack: () => void;
}

export function GuideScreen({ onBack }: GuideScreenProps) {
  const { t } = useI18n();

  return (
    <div className="ambient-screen flex min-h-screen items-center justify-center px-4 py-12">
      <div className="fade-in relative z-10 w-full max-w-[680px] rounded-2xl border border-white/10 bg-white/[0.03] p-6 shadow-[0_8px_40px_rgba(0,0,0,0.55),0_0_32px_rgba(29,185,84,0.12)] backdrop-blur-xl sm:p-10">
        <div className="mb-7 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/10 bg-bg-tertiary px-4 py-2 text-xs font-semibold text-white/75 transition hover:-translate-x-0.5 hover:border-white/20 hover:bg-bg-hover hover:text-white"
          >
            <ChevronLeft className="h-4 w-4" />
            <span>{t('guideBackBtn')}</span>
          </button>
          <LanguageToggle />
        </div>

        <div className="mb-8">
          <h1 className="mb-2.5 text-2xl font-extrabold tracking-tight text-white sm:text-[1.85rem]">
            {t('guideTitle')}
          </h1>
          <p className="text-sm leading-relaxed text-white/70">{t('guideSubtitle')}</p>
        </div>

        <div className="flex flex-col gap-4">
          <div className="flex gap-4 rounded-xl border border-white/10 bg-bg-secondary p-5 transition hover:border-white/15 hover:bg-bg-hover max-sm:flex-col">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-bg-tertiary font-extrabold text-accent">
              1
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="mb-1.5 text-base font-bold text-white">{t('guideStep1Title')}</h2>
              <p className="text-sm leading-relaxed text-white/70">{t('guideStep1Desc')}</p>
              <a
                href="https://www.spotify.com/account/privacy/"
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-xs font-bold text-bg-primary transition hover:-translate-y-0.5 hover:bg-accent-hover"
              >
                <span>{t('guideStep1Btn')}</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          <div className="flex gap-4 rounded-xl border border-white/10 bg-bg-secondary p-5 transition hover:border-white/15 hover:bg-bg-hover max-sm:flex-col">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-bg-tertiary font-extrabold text-accent">
              2
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="mb-1.5 text-base font-bold text-white">{t('guideStep2Title')}</h2>
              <p
                className="text-sm leading-relaxed text-white/70 [&_strong]:text-white"
                dangerouslySetInnerHTML={{ __html: t('guideStep2Desc') }}
              />
              <div className="mt-3 flex items-start gap-2.5 rounded-lg border border-amber-400/25 bg-amber-400/[0.08] px-3.5 py-2.5 text-xs leading-relaxed text-amber-300">
                <span aria-hidden="true">⚠️</span>
                <span
                  className="[&_strong]:text-amber-200"
                  dangerouslySetInnerHTML={{ __html: t('guideStep2Tip') }}
                />
              </div>
            </div>
          </div>

          <div className="flex gap-4 rounded-xl border border-white/10 bg-bg-secondary p-5 transition hover:border-white/15 hover:bg-bg-hover max-sm:flex-col">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-bg-tertiary font-extrabold text-accent">
              3
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="mb-1.5 text-base font-bold text-white">{t('guideStep3Title')}</h2>
              <p
                className="text-sm leading-relaxed text-white/70 [&_strong]:text-white"
                dangerouslySetInnerHTML={{ __html: t('guideStep3Desc') }}
              />
            </div>
          </div>

          <div className="flex gap-4 rounded-xl border border-white/10 bg-bg-secondary p-5 transition hover:border-white/15 hover:bg-bg-hover max-sm:flex-col">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-bg-tertiary font-extrabold text-accent">
              4
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="mb-1.5 text-base font-bold text-white">{t('guideStep4Title')}</h2>
              <p
                className="text-sm leading-relaxed text-white/70 [&_strong]:text-white"
                dangerouslySetInnerHTML={{ __html: t('guideStep4Desc') }}
              />
            </div>
          </div>

          <div className="flex gap-4 rounded-xl border border-accent/45 bg-gradient-to-br from-accent/10 to-bg-secondary p-5 transition hover:border-accent max-sm:flex-col">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent font-extrabold text-bg-primary">
              5
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="mb-1.5 text-base font-bold text-white">{t('guideStep5Title')}</h2>
              <p
                className="text-sm leading-relaxed text-white/75 [&_strong]:text-white"
                dangerouslySetInnerHTML={{ __html: t('guideStep5Desc') }}
              />
              <button
                type="button"
                onClick={onBack}
                className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-bold text-bg-primary transition hover:-translate-y-0.5 hover:bg-accent-hover hover:shadow-[0_0_24px_rgba(29,185,84,0.3)]"
              >
                {t('guideCtaReady')}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
