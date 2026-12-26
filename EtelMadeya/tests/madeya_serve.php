<?php
/* Runs the app copy for the browser tests. Prints the address, stops when its input closes. */
require __DIR__ . '/madeya_testkit.php';
list($base, $pdo) = kit_start('madeya_test_ui' . (int) getenv('MADEYA_W'));
$today = date_create('now', new DateTimeZone('Africa/Addis_Ababa'))->format('Y-m-d');
$pdo->exec("UPDATE controllers SET station_name = 'Test Station One', full_name = 'Test Staff' WHERE id = 1");
$pdo->exec("INSERT INTO queue (controller_id, vehicle_type_id, plate_number, plate_parity, token, position, batch_id) VALUES (1,3,'1-SD-10001','odd','AAAA1111',1,1), (1,3,'2-SD-10002','even','AAAA1112',2,1)");
$pdo->exec("INSERT INTO report (controller_id, vehicle_type_id, plate_number, token, registered_at, report_date) VALUES (1,3,'4-SD-10003','AAAA1113','$today 07:00:00','$today')");
echo $base, "\n";
while (!feof(STDIN)) fgets(STDIN);
