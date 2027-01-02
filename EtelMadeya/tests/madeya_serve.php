<?php
/* Runs the app copy for the browser tests. Prints the address, stops when its input closes. */
require __DIR__ . '/madeya_testkit.php';
list($base, $pdo) = kit_start('madeya_test_ui' . (int) getenv('MADEYA_W'));
$today = date_create('now', new DateTimeZone('Africa/Addis_Ababa'))->format('Y-m-d');
$pdo->exec("UPDATE controllers SET station_name = 'Test Station One', full_name = 'Test Staff' WHERE id = 1");
$pdo->exec("INSERT INTO queue (controller_id, vehicle_type_id, plate_number, plate_parity, token, position, batch_id) VALUES (1,3,'1-SD-10001','odd','AAAA1111',1,1), (1,3,'2-SD-10002','even','AAAA1112',2,1)");
$pdo->exec("INSERT INTO report (controller_id, vehicle_type_id, plate_number, token, registered_at, report_date) VALUES (1,3,'4-SD-10003','AAAA1113','$today 07:00:00','$today')");
if (getenv('MADEYA_STATIONS')) {   // for the stations test: places on the map, a second and a closed station
    $pdo->exec("ALTER TABLE controllers ADD COLUMN latitude DECIMAL(10,7) NULL, ADD COLUMN longitude DECIMAL(10,7) NULL, ADD COLUMN is_open TINYINT(1) NOT NULL DEFAULT 1, ADD COLUMN open_hours VARCHAR(60) NULL");
    $pdo->exec("UPDATE controllers SET latitude = 7.0621, longitude = 38.4763, open_hours = '06:00 - 22:00', station_address = 'Piazza' WHERE id = 1");
    $pdo->exec("INSERT INTO controllers (id, username, password, full_name, station_name, station_address, latitude, longitude, is_open) VALUES
        (2,'two','x','Second','Lake Station','Lake road',7.0505,38.4700,1), (3,'three','x','Third','Shut Station','Old town',7.0700,38.4900,0)");
}
if (getenv('MADEYA_TANK')) {   // for the staff test: private cars have a tank size, the other types do not
    $pdo->exec("ALTER TABLE vehicle_types ADD COLUMN tank_liters DECIMAL(7,1) NULL DEFAULT NULL");
    $pdo->exec("UPDATE vehicle_types SET tank_liters = 40 WHERE id = 3");
}
echo $base, "\n";
while (!feof(STDIN)) fgets(STDIN);
