import { useT } from '../../../i18n/LanguageProvider';
import { LANGUAGE_LABELS, type Language } from '../../../i18n';

const ORDER: Language[] = ['en', 'fr'];

export function LanguageToggle() {
  const { lang, setLang, t } = useT();

  return (
    <div
      role="group"
      aria-label={t('language.aria')}
      className="inline-flex items-center rounded-md bg-surface-3 p-0.5 app-no-drag"
    >
      {ORDER.map((code) => {
        const active = lang === code;
        return (
          <button
            key={code}
            type="button"
            onClick={() => setLang(code)}
            title={LANGUAGE_LABELS[code]}
            aria-label={LANGUAGE_LABELS[code]}
            aria-pressed={active}
            className={`h-6 rounded px-2 text-[11px] font-semibold uppercase transition ${
              active ? 'bg-surface text-fg shadow-xs' : 'text-muted hover:text-fg'
            }`}
          >
            {code}
          </button>
        );
      })}
    </div>
  );
}
