// How often to take and send a position, by what the driver is doing. No React or phone modules here.
export interface TrackingPlan {
  takeEveryMs: number; // asked from the phone's location service
  sendEveryMs: number; // 0 = send each time points arrive
}

export function trackingPlan(inTrip: boolean, saveData: boolean): TrackingPlan {
  // In a trip every 5 s for the meter; "Save mobile data" sends them together, less often.
  if (inTrip) return { takeEveryMs: 5000, sendEveryMs: saveData ? 12500 : 0 };
  // Waiting for a request: slower. The server counts a driver as present for 3 minutes.
  return { takeEveryMs: saveData ? 25000 : 10000, sendEveryMs: 0 };
}
