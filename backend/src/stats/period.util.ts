export type StatsPeriod = 'day' | 'week' | 'month';

export function resolveRange(
  by: StatsPeriod,
  from?: string,
  to?: string,
): { from: Date; to: Date } {
  if (from && to) {
    const start = new Date(from);
    start.setHours(0, 0, 0, 0);
    const end = new Date(to);
    end.setHours(23, 59, 59, 999);
    return { from: start, to: end };
  }

  const now = new Date();
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);

  if (by === 'week') {
    const day = start.getDay(); // 0 = Sunday
    const diffToMonday = day === 0 ? 6 : day - 1;
    start.setDate(start.getDate() - diffToMonday);
  } else if (by === 'month') {
    start.setDate(1);
  }

  return { from: start, to: end };
}
