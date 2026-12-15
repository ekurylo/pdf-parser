const amountFormat = new Intl.NumberFormat('pl-PL', {
  // Bez tego pl-PL nie grupuje liczb czterocyfrowych (8600,00 zamiast 8 600,00).
  useGrouping: 'always',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const dateTimeFormat = new Intl.DateTimeFormat('pl-PL', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export function formatAmount(value: number): string {
  return amountFormat.format(value);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : dateTimeFormat.format(date);
}

export function formatPages(count: number): string {
  const lastTwo = count % 100;
  const last = count % 10;
  if (count === 1) return '1 strona';
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return `${count} strony`;
  return `${count} stron`;
}
