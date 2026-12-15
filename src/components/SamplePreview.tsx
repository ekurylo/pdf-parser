import { JsonView } from './JsonView';

// Skrócony, prawdziwy kształt wyniku dla pliku public/sample/przykladowa-oferta.pdf.
const SAMPLE_TEXT = JSON.stringify(
  {
    document: {
      fileName: 'przykladowa-oferta.pdf',
      pages: 2,
      language: 'pl',
      type: 'oferta',
      title: 'Oferta: sklep internetowy',
      date: '2026-11-03',
    },
    summary: 'Studio Bursztyn oferuje…',
    amounts: [{ value: 48500, currency: 'PLN', context: 'cena netto wdrożenia' }],
  },
  null,
  2,
);

/** Pokazuje przed wgraniem pliku, jaki wynik użytkownik dostanie. */
export function SamplePreview() {
  return (
    <aside className="panel preview" aria-label="Przykładowy wynik">
      <div className="panel__head">
        <span className="micro">Co otrzymasz</span>
        <span className="mono-note">przykladowa-oferta.insight.json</span>
      </div>
      <JsonView text={SAMPLE_TEXT} label="Przykładowy wynik w formacie JSON" />
      <p className="preview__foot">
        oraz <span className="mono">keyPoints</span>, <span className="mono">entities</span>,{' '}
        <span className="mono">dates</span>, <span className="mono">keywords</span>
      </p>
    </aside>
  );
}
