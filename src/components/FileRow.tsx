import type { ReactNode } from 'react';
import { FileIcon } from './icons';

interface FileRowProps {
  name: string;
  size?: string;
  action?: ReactNode;
}

/** Wiersz z nazwą analizowanego pliku — wspólny dla ładowania i błędu. */
export function FileRow({ name, size, action }: FileRowProps) {
  return (
    <div className="file">
      <FileIcon />
      <span className="file__name">{name}</span>
      {size !== undefined && <span className="file__size">{size}</span>}
      {action !== undefined && <span className="file__action">{action}</span>}
    </div>
  );
}
