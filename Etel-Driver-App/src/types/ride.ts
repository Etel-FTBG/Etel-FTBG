// Field names verified against RideController.php's actual SELECT/ok() calls
// (driver_get_nearby_requests :2253, rides_get_active_for_driver in
// lib/ride_fare.php:264) rather than assumed.

export interface NearbyRideRequest {
  id: number;
  pickup_lat: number | null;
  pickup_lng: number | null;
  pickup_address?: string;
  dropoff_lat: number | null;
  dropoff_lng: number | null;
  dropoff_address?: string;
  distance_km?: number;
  fare_final?: number;
  rider_offer?: number | string; // the price the rider offered
  fare_estimate?: number;
  expires_at?: string;
  created_at?: string;
  passenger_name?: string;
  distance_from_driver_km?: number;
  left_s?: number | string; // seconds until the request ends, counted by the server (since N3a)
  age_s?: number | string;
  offer_max?: number | string; // the most a driver may ask (only when the rider offered a price)
  my_counter?: number | string | null; // the price this driver asked and the rider has not answered
  payment_method?: string;
  booked_by?: string; // booked for someone else: who booked
  rider_rating?: number | string; // of the rider, since N3a
  rider_trips?: number | string;
}

export type RideStatus =
  | 'searching'
  | 'accepted'
  | 'in_progress'
  | 'arrived'
  | 'completed'
  | 'cancelled';

// `rides.*` plus passenger_name/passenger_phone (joined), plus a fare
// breakdown merged in only while in_progress/arrived (fare_base,
// fare_distance, fare_wait, fare_subtotal, fare_surge_mult, fare_surge_etb,
// fare_total, wait_minutes, wait_active).
export interface ActiveRide {
  id: number;
  status: RideStatus;
  pickup_lat: number | null;
  pickup_lng: number | null;
  pickup_address?: string;
  dropoff_lat: number | null;
  dropoff_lng: number | null;
  dropoff_address?: string;
  vehicle_type: string;
  passenger_name?: string;
  passenger_phone?: string;
  distance_km?: number;
  fare_estimate?: number;
  fare_final?: number;
  fare_base?: number;
  fare_distance?: number;
  fare_wait?: number;
  fare_subtotal?: number;
  fare_surge_mult?: number;
  fare_surge_etb?: number;
  fare_total?: number;
  meter_fare?: number;
  traveled_km?: number;
  wait_active?: boolean;
  wait_minutes?: number;
  [key: string]: unknown;
}

// driver_update_location's `meter` field (RideController.php:1352).
export interface FareMeter {
  ride_id: number;
  traveled_km: number;
  meter_fare: number;
  wait_active: boolean;
  wait_minutes?: number;
  wait_auto_stopped?: boolean;
  low_accuracy?: boolean;
  [key: string]: unknown;
}
