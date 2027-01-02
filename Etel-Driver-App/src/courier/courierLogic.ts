export type CourierJobFilter = 'all' | 'shop' | 'package' | 'best';

export interface CourierJob {
  id: number | string;
  status?: string;
  order_kind?: string | null;
  delivery_fee?: number | string | null;
  fare_total?: number | string | null;
  [key: string]: unknown;
}

export function courierPay(job: CourierJob): number | null {
  const raw = job.delivery_fee;
  if (typeof raw !== 'number' && typeof raw !== 'string') return null;
  if (typeof raw === 'string' && raw.trim() === '') return null;
  const amount = Number(raw);
  return Number.isFinite(amount) && amount >= 0 ? amount : null;
}

export function formatCourierPay(amount: number): string {
  return 'ETB ' + amount.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

export function filterCourierJobs<T extends CourierJob>(jobs: T[], filter: CourierJobFilter): T[] {
  const selected = jobs.filter((job) => {
    if (filter === 'shop') return job.order_kind !== 'package';
    if (filter === 'package') return job.order_kind === 'package';
    return true;
  });
  if (filter !== 'best') return selected;
  return selected.slice().sort((a, b) => {
    const payA = courierPay(a);
    const payB = courierPay(b);
    if (payA === null) return payB === null ? 0 : 1;
    if (payB === null) return -1;
    return payB - payA;
  });
}

export function hasActiveCourierOrder(orders: { status?: string }[]): boolean {
  return orders.some((order) => !['delivered', 'cancelled', 'refunded'].includes(String(order.status || '').toLowerCase()));
}
