import { Icon } from './ui';

export type Tab = 'today' | 'program' | 'library' | 'history' | 'settings';

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'today', label: 'Aujourd’hui', icon: 'today' },
  { id: 'program', label: 'Programme', icon: 'program' },
  { id: 'library', label: 'Exercices', icon: 'library' },
  { id: 'history', label: 'Historique', icon: 'history' },
  { id: 'settings', label: 'Réglages', icon: 'settings' },
];

export function TabBar({ tab, onChange }: { tab: Tab; onChange: (t: Tab) => void }) {
  return (
    <nav
      className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t pt-1.5"
      style={{ background: 'var(--tabbar)', borderColor: 'var(--separator)', WebkitBackdropFilter: 'saturate(180%) blur(24px)', backdropFilter: 'saturate(180%) blur(24px)' }}
    >
      <div className="mx-auto flex max-w-xl">
        {TABS.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => onChange(t.id)}
              className="tap flex flex-1 flex-col items-center gap-0.5 pb-0.5 text-[10.5px] font-semibold transition"
              style={{ color: active ? 'var(--work)' : 'var(--muted)' }}
              aria-current={active ? 'page' : undefined}
            >
              <Icon name={t.icon} size={26} strokeWidth={active ? 2.3 : 1.8} />
              {t.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
