/**
 * How wide each section of the library stands, so that sections with a few puzzles share a row and little stays empty.
 * The order never changes. `counts` are the tiles of each section, `columns` the tiles that fit side by side; the answer
 * is a width in tiles for every section, and the widths fill whole rows from left to right.
 */
export function packSections(counts: readonly number[], columns: number): number[] {
  const MIN = Math.min(2, columns);
  /** Height of a heading, in tiles. */
  const HEADING = 0.8;
  const width = (n: number, rows: number) => Math.min(columns, Math.max(MIN, Math.ceil(n / rows)));

  // best[i]: the lowest total height of the sections from i on, and where the first shelf ends with how many rows.
  const best: { height: number; end: number; rows: number }[] = Array.from({ length: counts.length + 1 }, () => ({ height: Infinity, end: 0, rows: 0 }));
  best[counts.length].height = 0;
  for (let i = counts.length - 1; i >= 0; i--) {
    for (let end = i + 1; end <= counts.length; end++) {
      const shelf = counts.slice(i, end);
      if (shelf.length * MIN > columns) break;
      const most = Math.max(...shelf.map((n) => Math.ceil(n / MIN)));
      for (let rows = 1; rows <= most; rows++) {
        const fits = shelf.length === 1 ? Math.ceil(counts[i] / columns) <= rows : shelf.reduce((s, n) => s + width(n, rows), 0) <= columns;
        if (!fits) continue;
        const height = rows + HEADING + best[end].height;
        if (height < best[i].height - 1e-9) best[i] = { height, end, rows };
        break;
      }
    }
  }

  const spans: number[] = [];
  for (let i = 0; i < counts.length; ) {
    const { end, rows } = best[i];
    const shelf = counts.slice(i, end).map((n) => width(n, rows));
    // The columns left over go to whoever has the most tiles in a column.
    for (let free = columns - shelf.reduce((a, b) => a + b, 0); free > 0; free--) {
      let k = 0;
      for (let j = 1; j < shelf.length; j++) if (counts[i + j] / shelf[j] > counts[i + k] / shelf[k]) k = j;
      shelf[k]++;
    }
    spans.push(...shelf);
    i = end;
  }
  return spans;
}
