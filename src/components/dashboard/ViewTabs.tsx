import { useEffect, useRef } from 'react';
import { Sparkles } from 'lucide-react';
import { useI18n } from '../../i18n/useI18n';
import type { ViewMode } from '../../types/app';

interface ViewTabsProps {
  activeView: ViewMode;
  onSelectView: (view: ViewMode) => void;
}

const TAB_ITEMS: Array<{ id: ViewMode; labelKey: 'tabTotal' | 'tabByYear' | 'tabRecap' | 'tabStats' | 'tabSearch' | 'tabStudio'; accent?: boolean }> = [
  { id: 'total', labelKey: 'tabTotal' },
  { id: 'byYear', labelKey: 'tabByYear' },
  { id: 'recap', labelKey: 'tabRecap' },
  { id: 'stats', labelKey: 'tabStats' },
  { id: 'search', labelKey: 'tabSearch' },
  { id: 'studio', labelKey: 'tabStudio', accent: true },
];

export function ViewTabs({ activeView, onSelectView }: ViewTabsProps) {
  const { t } = useI18n();
  const activeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView({
      block: 'nearest',
      inline: 'nearest',
    });
  }, [activeView]);

  return (
    <nav className="border-b border-white/[0.08] px-4 pt-3 sm:px-8 sm:pt-4" aria-label="Dashboard views">
      <div className="view-tabs-scroller" role="tablist" aria-label="Views">
        {TAB_ITEMS.map((tab) => {
          const isSelected = activeView === tab.id;
          return (
            <button
              key={tab.id}
              ref={isSelected ? activeRef : undefined}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => onSelectView(tab.id)}
              className={`view-tab-btn inline-flex cursor-pointer items-center gap-1.5 rounded-t-md px-4 py-2.5 text-sm font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-accent sm:px-5 ${
                isSelected
                  ? 'text-accent'
                  : 'text-white/65 hover:bg-white/[0.04] hover:text-white'
              }`}
            >
              {tab.accent && <Sparkles className="h-3.5 w-3.5 text-accent" aria-hidden="true" />}
              <span>{t(tab.labelKey)}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
