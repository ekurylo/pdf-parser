import { describe, expect, it } from 'vitest';
import { assignScansToChunks, planChunks, stripRepeatedLines } from './text';

describe('stripRepeatedLines', () => {
  it('usuwa nagłówki i stopki powtarzające się na większości stron', () => {
    const bodies = ['Definicje', 'Przedmiot umowy', 'Harmonogram', 'Wynagrodzenie', 'Podpisy'];
    const pages = bodies.map(
      (body, index) => `Umowa nr 14/2026 POUFNE\n${body}\nStrona ${index + 1} z 5`,
    );
    const stripped = stripRepeatedLines(pages);
    expect(stripped[0]).toBe('Definicje');
    expect(stripped.join('\n')).not.toContain('POUFNE');
    expect(stripped.join('\n')).not.toContain('z 5');
  });

  it('nie rusza krótkich dokumentów', () => {
    const pages = ['Nagłówek\nA', 'Nagłówek\nB'];
    expect(stripRepeatedLines(pages)).toEqual(pages);
  });
});

describe('planChunks (F-08)', () => {
  it('krótki dokument trafia do jednego fragmentu ze znacznikami stron', () => {
    const plan = planChunks(['Pierwsza', '', 'Trzecia'], 1000, 6);
    expect(plan.chunks).toHaveLength(1);
    expect(plan.chunks[0]).toContain('[Strona 1]');
    expect(plan.chunks[0]).toContain('[Strona 3]');
    expect(plan.chunks[0]).not.toContain('[Strona 2]');
    expect(plan.truncated).toBe(false);
  });

  it('dzieli długi dokument na granicach stron, nie przekraczając limitu', () => {
    const pages = Array.from({ length: 10 }, () => 'x'.repeat(300));
    const plan = planChunks(pages, 1000, 6);
    expect(plan.chunks.length).toBeGreaterThan(1);
    expect(plan.chunks.every((chunk) => chunk.length <= 1000)).toBe(true);
  });

  it('tnie stronę dłuższą niż limit i oznacza obcięcie zbyt długiego dokumentu', () => {
    const plan = planChunks(['y'.repeat(5000)], 1000, 3);
    expect(plan.chunks).toHaveLength(3);
    expect(plan.truncated).toBe(true);
  });
});

describe('assignScansToChunks', () => {
  it('dołącza skan do fragmentu, w którym leży jego strona', () => {
    const chunks = ['[Strona 1]\na\n\n[Strona 2]\nb', '[Strona 4]\nc\n\n[Strona 6]\nd'];
    const scans = [{ page: 3 }, { page: 5 }, { page: 9 }, { page: 2 }];
    expect(assignScansToChunks(chunks, scans)).toEqual([
      [{ page: 2 }],
      [{ page: 3 }, { page: 5 }, { page: 9 }],
    ]);
    expect(assignScansToChunks(chunks, scans, true)).toEqual([
      [{ page: 2 }],
      [{ page: 3 }, { page: 5 }],
    ]);
  });
});
