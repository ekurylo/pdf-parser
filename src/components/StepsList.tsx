const STEPS = [
  { title: 'Wgranie PDF', description: 'Sprawdzamy typ i rozmiar pliku' },
  { title: 'Odczyt tekstu', description: 'W przeglądarce, strona po stronie' },
  { title: 'Analiza AI', description: 'Podsumowanie i dane strukturalne' },
  { title: 'Wynik', description: 'Widok, podgląd i eksport JSON' },
] as const;

export function StepsList() {
  return (
    <ol className="steps">
      {STEPS.map((step, index) => (
        <li key={step.title} className="steps__item">
          <span className="steps__label">KROK {index + 1}</span>
          <strong>{step.title}</strong>
          <span className="steps__description">{step.description}</span>
        </li>
      ))}
    </ol>
  );
}
