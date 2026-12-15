import { describe, expect, it } from 'vitest';
import { AppError } from './errors';
import { MAX_FILE_BYTES } from './limits';
import { validatePdfFile } from './validateFile';

const PDF_HEADER = '%PDF-1.7\n';

function pdfFile(name: string, content: string, type = 'application/pdf'): File {
  return new File([content], name, { type });
}

async function errorCode(promise: Promise<void>): Promise<string> {
  try {
    await promise;
    return 'OK';
  } catch (error) {
    return error instanceof AppError ? error.code : 'OTHER';
  }
}

describe('validatePdfFile (F-01)', () => {
  it('akceptuje prawidłowy plik PDF', async () => {
    expect(await errorCode(validatePdfFile(pdfFile('a.pdf', PDF_HEADER)))).toBe('OK');
  });

  it('odrzuca plik o innym rozszerzeniu i typie', async () => {
    expect(await errorCode(validatePdfFile(pdfFile('a.txt', PDF_HEADER, 'text/plain')))).toBe(
      'NOT_PDF',
    );
  });

  it('odrzuca plik udający PDF (zła sygnatura)', async () => {
    expect(await errorCode(validatePdfFile(pdfFile('a.pdf', 'MZ to jest exe')))).toBe('NOT_PDF');
  });

  it('odrzuca pusty plik i plik powyżej 10 MB', async () => {
    expect(await errorCode(validatePdfFile(pdfFile('a.pdf', '')))).toBe('FILE_EMPTY');
    const big = pdfFile('a.pdf', PDF_HEADER + 'x'.repeat(MAX_FILE_BYTES));
    expect(await errorCode(validatePdfFile(big))).toBe('FILE_TOO_LARGE');
  });
});
