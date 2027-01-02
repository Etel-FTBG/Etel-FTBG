<?php
/* Etel Madeya - giving fuel: one car, one fill. Liters are saved only when the staff typed them. Plain ASCII. */
function madeyaServeVehicle($controllerId, $queueId, $gallons, $liters) {
    $bad = function ($msg, $code = 400, $more = []) { return ['success' => false, 'message' => $msg, 'http_code' => $code] + $more; };
    if (!$queueId) return $bad('Queue ID required');
    if ($gallons < 0 || $liters < 0 || $gallons > 10000 || $liters > 10000) return $bad('Check the fuel amount.');
    if ($dc = madeyaDayClosed($controllerId)) return madeyaDayClosedResult($dc);
    ensureTankColumn();
    db()->beginTransaction();
    try {
        // Locked until the end: a second tap waits here and then finds the car gone.
        // Own station only, so one station cannot serve (and remove) another station's car.
        $v = db()->fetchOne("SELECT * FROM queue WHERE id = ? AND controller_id = ? FOR UPDATE", [$queueId, $controllerId]);
        if (!$v) { db()->rollback(); return $bad('Vehicle not found', 200); }
        if ($liters <= 0 && $gallons <= 0) {   // one tap without liters: the station's tank is counted with the type's tank size
            $t = db()->fetchOne("SELECT tank_liters FROM vehicle_types WHERE id = ?", [$v['vehicle_type_id']]);
            if (!$t || (float)$t['tank_liters'] <= 0) { db()->rollback(); return $bad('Enter the liters given.', 400, ['code' => 'NEED_LITERS']); }
        }
        db()->insert('report', [
            'controller_id' => $v['controller_id'], 'vehicle_type_id' => $v['vehicle_type_id'], 'plate_number' => $v['plate_number'],
            'plate_parity' => $v['plate_parity'], 'driver_name' => $v['driver_name'], 'driver_phone' => $v['driver_phone'],
            'token' => $v['token'], 'queue_type' => $v['queue_type'], 'position' => $v['position'], 'priority_tier' => $v['priority_tier'],
            'fuel_amount_gallons' => $gallons, 'fuel_amount_liters' => $liters, 'registered_at' => $v['registered_at'], 'report_date' => date('Y-m-d')
        ]);
        db()->delete('queue', 'id = ?', [$queueId]);
        if ($gallons > 0 || $liters > 0) db()->query("UPDATE controllers SET fuel_used = fuel_used + ?, liters_used = liters_used + ? WHERE id = ?", [$gallons, $liters, $controllerId]);
        db()->commit();
    } catch (Exception $e) {
        db()->rollback();
        error_log('serve_vehicle failed: ' . $e->getMessage());
        return $bad('Failed to serve vehicle. Please try again.', 500);
    }
    madeyaFuelAlertCheck($controllerId);
    require_once __DIR__ . '/queue_alerts.php';
    madeyaQueueAlertLater($controllerId);   // "3 cars are left"
    return ['success' => true, 'message' => 'Vehicle served successfully', 'plate' => $v['plate_number'], 'http_code' => 200];
}
