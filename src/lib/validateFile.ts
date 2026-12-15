import { AppError } from './errors';
import { MAX_FILE_BYTES } from './limits';

const PDF_MAGIC = '%PDF-';

export async function validatePdfFile(file: File): Promise<void> {
  const hasPdfName = file.name.toLowerCase().endsWith('.pdf');
  const hasPdfType = file.type === 'application/pdf';
  if (!hasPdfName && !hasPdfType) throw new AppError('NOT_PDF');
  if (file.size === 0) throw new AppError('FILE_EMPTY');
  if (file.size > MAX_FILE_BYTES) throw new AppError('FILE_TOO_LARGE');

  const head = new Uint8Array(await file.slice(0, 1024).arrayBuffer());
  const headText = String.fromCharCode(...head);
  if (!headText.includes(PDF_MAGIC)) throw new AppError('NOT_PDF');
}
