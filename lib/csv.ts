export function toCSV<T extends Record<string, unknown>>(rows: T[], columns?: (keyof T | { key: keyof T; label: string })[]): string {
  if (!rows.length) return "";
  const cols = columns
    ? columns.map((c) => (typeof c === "object" && "key" in c ? c : { key: c, label: String(c) }))
    : (Object.keys(rows[0]) as (keyof T)[]).map((k) => ({ key: k, label: String(k) }));

  const escape = (val: unknown): string => {
    if (val == null) return "";
    let s = typeof val === "object" ? JSON.stringify(val) : String(val);
    if (s.includes(",") || s.includes("\"") || s.includes("\n")) {
      s = `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const header = cols.map((c) => escape(c.label)).join(",");
  const body = rows.map((row) => cols.map((c) => escape(row[c.key])).join(",")).join("\n");
  return `${header}\n${body}`;
}

export function downloadCSV(filename: string, csv: string) {
  if (typeof window === "undefined") return;
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function exportRowsAsCSV<T extends Record<string, unknown>>(
  filename: string,
  rows: T[],
  columns?: (keyof T | { key: keyof T; label: string })[]
) {
  downloadCSV(filename, toCSV(rows, columns));
}
