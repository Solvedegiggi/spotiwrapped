import { useI18n } from '../../i18n/useI18n';

export function LanguageToggle() {
  const { language, setLanguage } = useI18n();

  return (
    <div
      className="flex gap-1 rounded-full bg-bg-tertiary p-[3px]"
      role="group"
      aria-label="Language"
    >
      {(['it', 'en'] as const).map((lang) => {
        const active = language === lang;
        return (
          <button
            key={lang}
            type="button"
            onClick={() => setLanguage(lang)}
            aria-pressed={active}
            className={`cursor-pointer rounded-full px-3 py-[5px] text-xs font-semibold tracking-wider uppercase transition-all duration-150 ${
              active
                ? 'bg-accent text-bg-primary shadow-sm'
                : 'text-white/70 hover:text-white'
            }`}
          >
            {lang}
          </button>
        );
      })}
    </div>
  );
}
