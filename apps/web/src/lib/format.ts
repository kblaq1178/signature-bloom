const intFmt = new Intl.NumberFormat(undefined);

/** 4627 -> "4,627" in the visitor's locale. */
export const fmtInt = (n: number | bigint): string => intFmt.format(n);

/** Timestamp in the visitor's own time zone, e.g. "12/1/2026, 3:12:27 PM". */
export function fmtLocalTime(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString();
}

export function short(s: string, head = 10, tail = 6): string {
  return s.length > head + tail + 1 ? `${s.slice(0, head)}…${s.slice(-tail)}` : s;
}
