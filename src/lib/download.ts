import type { AnalysisResult } from './schema';

export function toJsonText(result: AnalysisResult): string {
  return JSON.stringify(result, null, 2);
}

/** umowa 14.pdf -> umowa-14.insight.json */
export function jsonFileName(pdfFileName: string): string {
  const base = pdfFileName
    .replace(/\.pdf$/i, '')
    .replace(/[^\p{L}\p{N}_-]+/gu, '-')
    .replace(/^-+|-+$/g, '');
  return `${base === '' ? 'dokument' : base}.insight.json`;
}

export function downloadJson(result: AnalysisResult): void {
  const blob = new Blob([toJsonText(result)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = jsonFileName(result.document.fileName);
  document.body.append(link);
  link.click();
  link.remove();
  // Zwolnienie adresu po zakończeniu bieżącego zadania — część przeglądarek inaczej anuluje pobieranie.
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 30_000);
}
