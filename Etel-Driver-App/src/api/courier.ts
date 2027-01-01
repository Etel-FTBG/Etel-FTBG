import { boot } from './client';
import type { CourierJob } from '../courier/courierLogic';

export interface CourierProfile {
  status: string;
  approval_status: string;
  approval_note?: string | null;
  courier_code?: string | null;
  vehicle_type?: string | null;
  plate_number?: string | null;
  zone?: string | null;
  rating?: number | string | null;
}

export interface CourierJobsResponse {
  orders?: CourierJob[];
  count?: number;
}

export interface CourierDemandResponse {
  areas?: { lat: number; lng: number; area?: string; level?: string }[];
  hexes?: { q: number; r: number; heat?: number }[];
  size_m?: number;
}

export function getCourierProfile(): Promise<CourierProfile> {
  return boot<CourierProfile>('courier_get_profile');
}

export function getCourierJobs(): Promise<CourierJobsResponse> {
  return boot<CourierJobsResponse>('courier_get_available_orders', { pkg: 1 });
}

export function getCourierOrders(): Promise<CourierJobsResponse> {
  return boot<CourierJobsResponse>('courier_get_my_orders', { pkg: 1 });
}

export function getCourierDemand(): Promise<CourierDemandResponse> {
  return boot<CourierDemandResponse>('courier_get_demand');
}
