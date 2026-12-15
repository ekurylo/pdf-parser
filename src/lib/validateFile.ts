import { AppError } from './errors';
import { MAX_FILE_BYTES } from './limits';

const PDF_MAGIC = '%PDF-';

/**
 * F-01: tylko PDF, maks. 10 MB. Sprawdzamy rozszerzenie/typ MIME oraz pierwsze bajty pliku,
 * bo samą nazwę i typ łatwo podmienić.
 */
export async function validatePdfFile(file: File): Promise<void> {
  const hasPdfName = file.name.toLowerCase().endsWith('.pdf');
  const hasPdfType = file.type === 'application/pdf';
  if (!hasPdfName && !hasPdfType) throw new AppError('NOT_PDF');
  if (file.size === 0) throw new AppError('FILE_EMPTY');
  if (file.size > MAX_FILE_BYTES) throw new AppError('FILE_TOO_LARGE');

  // Specyfikacja dopuszcza kilka bajtów przed nagłówkiem, więc szukamy go na początku pliku.
  const head = new Uint8Array(await file.slice(0, 1024).arrayBuffer());
  const headText = String.fromCharCode(...head);
  if (!headText.includes(PDF_MAGIC)) throw new AppError('NOT_PDF');
}
