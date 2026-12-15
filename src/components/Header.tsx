interface HeaderProps {
  showNewAnalysis: boolean;
  onNewAnalysis: () => void;
}

const REPO_URL = import.meta.env.VITE_REPO_URL;

export function Logo() {
  return (
    <svg aria-hidden="true" width="28" height="28" viewBox="0 0 28 28" fill="none">
      <rect width="28" height="28" rx="7" fill="#ff4c25" />
      <path d="M9 7h7l4 4v10H9z" stroke="#0a0a0a" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M12 14h5M12 17.5h5" stroke="#0a0a0a" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function Header({ showNewAnalysis, onNewAnalysis }: HeaderProps) {
  return (
    <header className="header">
      <div className="header__inner">
        <div className="brand">
          <Logo />
          <span className="brand__name">PDF Insight</span>
        </div>
        <nav className="header__nav" aria-label="Główna nawigacja">
          {showNewAnalysis ? (
            <button type="button" className="btn btn--secondary" onClick={onNewAnalysis}>
              Nowa analiza
            </button>
          ) : (
            <a className="header__link" href="#historia">
              Historia analiz
            </a>
          )}
          {REPO_URL !== undefined && REPO_URL !== '' && (
            <a className="header__link" href={REPO_URL} target="_blank" rel="noreferrer">
              Kod na GitHubie
            </a>
          )}
        </nav>
      </div>
    </header>
  );
}
