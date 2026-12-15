import { describe, expect, it } from 'vitest';
import { jsonFileName } from './download';

describe('jsonFileName', () => {
  it('buduje bezpieczną nazwę pliku .json', () => {
    expect(jsonFileName('Umowa 14/2026 (final).PDF')).toBe('Umowa-14-2026-final.insight.json');
    expect(jsonFileName('.pdf')).toBe('dokument.insight.json');
  });
});
