import { NavLink } from 'react-router-dom';
import {
  BarChart3,
  ListChecks,
  Quote,
  Settings,
  Sun,
  Timer,
  type LucideIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useCloudStore } from '../store/useCloudStore';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Hoje', icon: Sun },
  { to: '/focus', label: 'Foco', icon: Timer },
  { to: '/routine', label: 'Rotina', icon: ListChecks },
  { to: '/quotes', label: 'Citações', icon: Quote },
  { to: '/history', label: 'Histórico', icon: BarChart3 },
  { to: '/settings', label: 'Ajustes', icon: Settings },
];

function navClass({ isActive }: { isActive: boolean }): string {
  return `nav-link ${isActive ? 'is-active' : ''}`;
}

function cloudSummary(status: string, signedIn: boolean): string {
  if (signedIn) {
    if (status === 'syncing' || status === 'loading') return 'Sincronizando…';
    if (status === 'error') return 'Erro ao sincronizar';
    return 'Tudo sincronizado';
  }
  return 'Dados salvos neste navegador.';
}

export function AppShell({ children }: { children: ReactNode }) {
  const user = useCloudStore((state) => state.user);
  const status = useCloudStore((state) => state.status);

  return (
    <div className="shell">
      <aside className="sidebar">
        <NavLink to="/" className="brand" aria-label="Beman — início">
          <span className="brand-mark" aria-hidden>
            B
          </span>
          <span className="brand-text">
            <span className="brand-name">Beman</span>
            <span className="brand-tagline">foco &amp; reflexão</span>
          </span>
        </NavLink>

        <nav className="sidebar-nav" aria-label="Navegação principal">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/'} className={navClass}>
              <Icon size={18} aria-hidden />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <p className="sidebar-foot">
          {cloudSummary(status, Boolean(user))}
          <br />
          <NavLink to="/settings" className="sidebar-link">
            {user ? 'Ver conta e nuvem' : 'Entrar para sincronizar'}
          </NavLink>
        </p>
      </aside>

      <div className="main-column">
        <header className="mobile-header">
          <NavLink to="/" className="brand" aria-label="Beman — início">
            <span className="brand-mark" aria-hidden>
              B
            </span>
            <span className="brand-text">
              <span className="brand-name">Beman</span>
              <span className="brand-tagline">foco &amp; reflexão</span>
            </span>
          </NavLink>
        </header>

        <main id="conteudo" className="content" tabIndex={-1}>
          {children}
        </main>
      </div>

      <nav className="mobile-nav" aria-label="Navegação principal">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === '/'} className={navClass}>
            <Icon size={20} aria-hidden />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
