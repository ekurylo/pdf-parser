import { describe, expect, it } from 'vitest';
import { noOrphans } from './typography';

describe('noOrphans', () => {
  it('przykleja jednoliterowe słowa do następnego wyrazu', () => {
    expect(noOrphans('Umowa o wdrożenie i utrzymanie w modelu SaaS')).toBe(
      'Umowa o wdrożenie i utrzymanie w modelu SaaS',
    );
  });

  it('nie zmienia dłuższych słów ani liter w środku wyrazu', () => {
    expect(noOrphans('do 31 marca')).toBe('do 31 marca');
    expect(noOrphans('data i')).toBe('data i');
  });
});

describe('noOrphans — kilka jednoliterowych słów z rzędu', () => {
  it('przykleja każde z nich', () => {
    expect(noOrphans('a i w domu')).toBe('a i w domu');
  });
});
