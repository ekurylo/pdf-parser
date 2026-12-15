import { CHUNK_CHARS, MAX_SCAN_PAGES } from '../lib/limits';
import type { ExtractedPdf } from '../lib/pdf';
import type { AnalysisResult } from '../lib/schema';
import { assignScansToChunks, planChunks } from '../lib/text';
import { postAnalyze } from './client';

export interface AnalyzeProgress {
  /** Numer bieżącego żądania i liczba wszystkich (dla długich dokumentów > 1). */
  current: number;
  total: number;
}

function withMeta(
  result: AnalysisResult,
  extracted: ExtractedPdf,
  truncated: boolean,
): AnalysisResult {
  const warnings = [...(result.meta?.warnings ?? [])];
  if (truncated) {
    warnings.push('Dokument jest bardzo długi — przeanalizowano tylko jego początkową część.');
  }
  if (extracted.scanPages.length > MAX_SCAN_PAGES) {
    warnings.push(
      `Dokument zawiera ${extracted.scanPages.length} zeskanowanych stron — odczytano pierwsze ${MAX_SCAN_PAGES}.`,
    );
  }
  return {
    ...result,
    meta: {
      analyzedAt: result.meta?.analyzedAt ?? new Date().toISOString(),
      model: result.meta?.model ?? 'nieznany',
      ocrPages: result.meta?.ocrPages ?? [],
      truncated: truncated || (result.meta?.truncated ?? false),
      warnings,
    },
  };
}

/**
 * Krok 3 przepływu. Krótki dokument = jedno żądanie. Długi dokument (F-08) = analiza
 * fragmentów jeden po drugim, a potem osobne żądanie łączące wyniki.
 */
export async function analyzeDocument(
  extracted: ExtractedPdf,
  signal: AbortSignal,
  onProgress: (progress: AnalyzeProgress) => void,
): Promise<AnalysisResult> {
  const { fileName, pages, scanImages } = extracted;
  const { chunks, truncated } = planChunks(extracted.pageTexts);
  const fullText = chunks.join('\n\n');

  if (chunks.length <= 1 || fullText.length <= CHUNK_CHARS) {
    onProgress({ current: 1, total: 1 });
    const result = await postAnalyze(
      { mode: 'document', fileName, pages, text: fullText, images: scanImages },
      signal,
    );
    return withMeta(result, extracted, truncated);
  }

  const total = chunks.length + 1;
  const partials: AnalysisResult[] = [];
  // Każdy skan idzie raz, razem z fragmentem, w którym leży jego strona.
  const imagesPerChunk = assignScansToChunks(chunks, scanImages, truncated);
  for (const [index, text] of chunks.entries()) {
    onProgress({ current: index + 1, total });
    const images = imagesPerChunk[index] ?? [];
    partials.push(
      await postAnalyze(
        { mode: 'chunk', fileName, pages, text, images, part: index + 1, parts: chunks.length },
        signal,
      ),
    );
  }

  onProgress({ current: total, total });
  const merged = await postAnalyze(
    { mode: 'merge', fileName, pages, partials: partials.map(({ meta: _meta, ...rest }) => rest) },
    signal,
  );
  const ocrPages = partials.flatMap((partial) => partial.meta?.ocrPages ?? []);
  const warnings = partials.flatMap((partial) => partial.meta?.warnings ?? []);
  return withMeta(
    {
      ...merged,
      meta: merged.meta && {
        ...merged.meta,
        ocrPages,
        truncated: partials.some((partial) => partial.meta?.truncated === true),
        warnings: [...new Set([...warnings, ...merged.meta.warnings])],
      },
    },
    extracted,
    truncated,
  );
}
