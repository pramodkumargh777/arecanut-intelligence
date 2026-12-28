import { toCsv } from "./csv";

/** Triggers a browser download of CSV rows. */
export function downloadCsv(rows: unknown[][], filename: string): void {
  const text = toCsv(rows);
  // Excel on Windows reads Kannada correctly only when the file starts with a byte order mark.
  const url = URL.createObjectURL(new Blob([/[^\x00-\x7f]/.test(text) ? `\uFEFF${text}` : text], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
