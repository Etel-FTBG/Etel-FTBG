import type { CourierJob } from './courierLogic';

export type Step = 'pickup' | 'delivery';
export interface Stop {
  name: string;
  address: string;
  phone: string;
  at: { lat: number; lng: number } | null;
}

export function activeOrders<T extends CourierJob>(orders: T[]): T[] {
  return orders.filter((o) => !['delivered', 'cancelled', 'refunded'].includes(String(o.status || '').toLowerCase()));
}

export const isPackage = (o: CourierJob): boolean => o.order_kind === 'package';

export function stageOf(o: CourierJob): 'pickup' | 'deliver' {
  return o.status === 'picked_up' || o.status === 'in_transit' ? 'deliver' : 'pickup';
}

const text = (...values: unknown[]): string => {
  for (const v of values) if (typeof v === 'string' && v.trim()) return v.trim();
  return '';
};

function place(lat: unknown, lng: unknown): Stop['at'] {
  const a = Number(lat);
  const b = Number(lng);
  return Number.isFinite(a) && Number.isFinite(b) && (a !== 0 || b !== 0) ? { lat: a, lng: b } : null;
}

export function stops(o: CourierJob): { from: Stop; to: Stop } {
  const pkg = isPackage(o);
  return {
    from: {
      name: pkg ? text(o.sender_name) : text(o.sg_business_name, o.from_zone),
      address: pkg ? text(o.pickup_address, o.from_zone) : text(o.sg_address, o.from_zone),
      phone: text(pkg ? o.sender_phone : o.sg_phone),
      at: pkg ? place(o.pickup_lat, o.pickup_lng) : place(o.sg_lat, o.sg_lng),
    },
    to: {
      name: text(o.recipient_name),
      address: text(o.recipient_address, o.to_zone),
      phone: text(o.recipient_phone),
      at: place(o.delivery_lat, o.delivery_lng),
    },
  };
}

export function cashToCollect(o: CourierJob): number | null {
  if (String(o.payment_method || '').toLowerCase() !== 'cash') return null;
  const total = Number(o.fare_total);
  return Number.isFinite(total) && total > 0 ? total : null;
}

// What the shop or the customer scans in their app (the same text the web Courier draws).
export function qrText(orderId: number, type: Step): string {
  return JSON.stringify({ order_id: orderId, type });
}
