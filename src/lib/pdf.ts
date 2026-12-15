import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { AppError } from './errors';
import { MAX_IMAGE_BASE64_CHARS, MAX_SCAN_PAGES, SCAN_TEXT_THRESHOLD } from './limits';
import { stripRepeatedLines } from './text';

export interface PageImage {
  page: number;
  /** JPEG w base64, bez prefiksu data:. */
  data: string;
}

export interface ExtractedPdf {
  fileName: string;
  pages: number;
  /** Tekst każdej strony (indeks 0 = strona 1). Skany mają pusty tekst. */
  pageTexts: string[];
  /** Numery wszystkich stron bez warstwy tekstowej. */
  scanPages: number[];
  /** Obrazy pierwszych zeskanowanych stron (do odczytu przez model AI). */
  scanImages: PageImage[];
}

/** Szerokość renderowanego skanu w pikselach — ok. 150 dpi dla strony A4. */
const SCAN_RENDER_WIDTH = 1240;

async function readPageText(page: PDFPageProxy): Promise<string> {
  const content = await page.getTextContent();
  let text = '';
  for (const item of content.items) {
    if (!('str' in item)) continue;
    text += item.str;
    text += item.hasEOL ? '\n' : '';
  }
  return text.trim();
}

function toBase64Jpeg(canvas: HTMLCanvasElement, quality: number): string {
  return canvas.toDataURL('image/jpeg', quality).replace(/^data:image\/jpeg;base64,/, '');
}

async function renderPageImage(page: PDFPageProxy): Promise<string | null> {
  const baseViewport = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: SCAN_RENDER_WIDTH / baseViewport.width });
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  await page.render({ canvas, viewport }).promise;

  // Obniżamy jakość, aż obraz zmieści się w limicie backendu.
  for (const quality of [0.7, 0.5, 0.3]) {
    const data = toBase64Jpeg(canvas, quality);
    if (data.length <= MAX_IMAGE_BASE64_CHARS) return data;
  }
  return null;
}

function isPasswordError(error: unknown): boolean {
  return error instanceof Error && error.name === 'PasswordException';
}

/**
 * F-02 + F-10: czyta tekst z PDF w przeglądarce (plik nie opuszcza urządzenia jako PDF)
 * i przygotowuje obrazy zeskanowanych stron.
 */
export async function extractPdf(file: File, signal?: AbortSignal): Promise<ExtractedPdf> {
  // pdf.js ładujemy dopiero po wybraniu pliku — strona startowa pozostaje lekka.
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  // Adres workera generuje Vite, więc uwzględnia `base` wymagane przez GitHub Pages.
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

  const data = await file.arrayBuffer();
  signal?.throwIfAborted();
  const loadingTask = pdfjs.getDocument({ data });
  let pdf: PDFDocumentProxy;
  try {
    pdf = await loadingTask.promise;
  } catch (error) {
    await loadingTask.destroy();
    throw new AppError(isPasswordError(error) ? 'PDF_PASSWORD' : 'PDF_UNREADABLE');
  }

  try {
    const rawTexts: string[] = [];
    const scanPages: number[] = [];
    const scanImages: PageImage[] = [];

    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      // „Anuluj" przerywa odczyt między stronami; finally niżej zatrzymuje worker pdf.js.
      signal?.throwIfAborted();
      const page = await pdf.getPage(pageNumber);
      const text = await readPageText(page);
      const isScan = text.replace(/\s/g, '').length < SCAN_TEXT_THRESHOLD;

      if (isScan) {
        scanPages.push(pageNumber);
        if (scanImages.length < MAX_SCAN_PAGES) {
          const data = await renderPageImage(page);
          if (data !== null) scanImages.push({ page: pageNumber, data });
        }
      }
      rawTexts.push(isScan ? '' : text);
      page.cleanup();
    }

    const pageTexts = stripRepeatedLines(rawTexts);
    if (pageTexts.every((text) => text.trim() === '') && scanImages.length === 0) {
      throw new AppError('NO_TEXT');
    }
    return { fileName: file.name, pages: pdf.numPages, pageTexts, scanPages, scanImages };
  } catch (error) {
    if (signal?.aborted === true) throw error;
    throw error instanceof AppError ? error : new AppError('PDF_UNREADABLE');
  } finally {
    // Zwalnia pamięć i zatrzymuje worker pdf.js.
    await loadingTask.destroy();
  }
}
