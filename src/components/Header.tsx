import { Logo } from './icons';

interface HeaderProps {
  showNewAnalysis: boolean;
  onNewAnalysis: () => void;
}

const REPO_URL = import.meta.env.VITE_REPO_URL;

export function Header({ showNewAnalysis, onNewAnalysis }: HeaderProps) {
  return (
    <header className="top">
      <div className="wrap top__inner">
        <div className="brand">
          <Logo />
          <span>PDF Insight</span>
        </div>
        <nav className="nav" aria-label="Główna nawigacja">
          {!showNewAnalysis && <a href="#historia">Historia</a>}
          {REPO_URL !== undefined && REPO_URL !== '' && (
            <a href={REPO_URL} target="_blank" rel="noreferrer">
              Kod na GitHubie
            </a>
          )}
          {showNewAnalysis && (
            <button type="button" className="btn btn--secondary btn--sm" onClick={onNewAnalysis}>
              Nowa analiza
            </button>
          )}
        </nav>
      </div>
    </header>
  );
}
