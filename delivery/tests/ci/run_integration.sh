#!/usr/bin/env bash
# Runs every check CI runs, against a database + php -S you point it at.
# Same script locally and in GitHub Actions, so "works on my machine" = CI.
#
#   FRESH_DB=1 ./tests/ci/run_integration.sh   # also rebuilds the DB first
#
# Needs: php, python3, mysql client, a MariaDB reachable via api/.env
# (APP_ENV=development, CRON_DISPATCH_KEY=test_cron_key). THROWAWAY DB ONLY.
set -uo pipefail
cd "$(dirname "$0")/../.."
PORT="${PORT:-8765}"
DB="${ETEL_TEST_DB_NAME:-etel_delivery}"

if [ "${FRESH_DB:-0}" = "1" ]; then
  mysql ${MYSQL_ADMIN_ARGS:-} -e "DROP DATABASE IF EXISTS \`$DB\`; CREATE DATABASE \`$DB\` CHARACTER SET utf8mb4;" || exit 1
  rm -f api/.schema_done api/.tip_column_ok api/.order_pay_columns_ok api/.price_offer_ok api/.users_token_version_ok api/.goal_tiers_ok   # runtime markers; stale once the DB is rebuilt
  mysql ${MYSQL_ADMIN_ARGS:-} "$DB" < api/seeds/complete_migration.sql >/dev/null 2>&1 || true
  php api/migrate.php --apply || exit 1
  mysql ${MYSQL_ADMIN_ARGS:-} "$DB" < api/seeds/admin_demo_accounts.sql >/dev/null || exit 1
fi

# The other smokes sign couriers up and put them straight to work, so approval is off for the run;
# tests/courier_approval_smoke.py switches it on for itself and puts it back.
(cd tests && python3 -c "import etel_test_db as t; print(t.run_sql(\"INSERT INTO pricing_rules (rule_key, rule_value, description) VALUES ('courier_require_approval', 0, 'CI: couriers start work without approval') ON DUPLICATE KEY UPDATE rule_value = 0\"))") || true
# The trip-start PIN is ON by default (audit C4). The other smokes start trips without a rider app, so the PIN is switched off for the run;
# tests/ride_pin_default_smoke.py removes the rule for itself and puts it back.
(cd tests && python3 -c "import etel_test_db as t; print(t.run_sql(\"INSERT INTO pricing_rules (rule_key, rule_value, description) VALUES ('ride_pin_required', 0, 'CI: no trip PIN in the other smokes') ON DUPLICATE KEY UPDATE rule_value = 0\"))") || true
# Admins must have two-step sign-in (the launch default). The demo admin has none, so the other smokes run with the rule off;
# tests/admin_2fa_required_smoke.py switches it on for itself and puts it back.
(cd tests && python3 -c "import etel_test_db as t; print(t.run_sql(\"INSERT INTO pricing_rules (rule_key, rule_value, description) VALUES ('require_admin_2fa', 0, 'CI: demo admin has no two-step sign-in') ON DUPLICATE KEY UPDATE rule_value = 0\"))") || true
# The courier is told only after the shop taps Start Preparing (api/lib/shop_first.php). The older smokes let a courier take a shop order at once,
# so the rule is off for the run; tests/shop_first_smoke.py switches it on for itself and puts it back.
(cd tests && python3 -c "import etel_test_db as t; print(t.run_sql(\"INSERT INTO pricing_rules (rule_key, rule_value, description) VALUES ('courier_after_shop', 0, 'CI: older smokes let a courier take a shop order at once; tests/shop_first_smoke.py switches the rule on for itself') ON DUPLICATE KEY UPDATE rule_value = 0\"))") || true

PHP_CLI_SERVER_WORKERS=4 php -d auto_prepend_file="$PWD/tests/ci/pay_stub_prepend.php" -S 127.0.0.1:"$PORT" -t . >/tmp/etel-php.log 2>&1 &
SRV=$!
trap 'kill $SRV 2>/dev/null' EXIT
for i in $(seq 1 30); do curl -s -o /dev/null "http://127.0.0.1:$PORT/api/list-zones.php" && break; sleep 0.5; done

rc=0
run() { echo; echo "=== $*"; "$@" || { echo "!!! FAILED: $*"; rc=1; }; }
run python3 tests/ci/check_migrations.py
run python3 tests/ci/check_vehicle_pic.py
run python3 tests/ci/check_courier_marker.py
run python3 tests/ci/check_driver_desk.py
run python3 tests/ci/check_courier_desk.py
run php tests/native_courier_test.php
run python3 tests/ci/check_menucat_photo.py
run python3 tests/ci/check_reserved_columns.py
run python3 tests/ci/check_xss_sinks.py
run python3 tests/security_regression_smoke.py
run python3 tests/authz_matrix_smoke.py
run python3 tests/admin_2fa_required_smoke.py
run python3 tests/standalone_auth_smoke.py
run python3 tests/etel_code_login_smoke.py
run python3 tests/auditor_findings_smoke.py
run python3 tests/manual_pay_guard_smoke.py
run python3 tests/package_smoke.py
run python3 tests/package_guard_smoke.py
run python3 tests/package_courier_share_smoke.py
run python3 tests/agreements_smoke.py
run python3 tests/cart_vehicle_smoke.py
run python3 tests/track_stage_smoke.py
run python3 tests/sg_order_view_smoke.py
run python3 tests/delivery_fees_smoke.py
run python3 tests/order_refusal_smoke.py
run python3 tests/ai_tools_smoke.py
run python3 tests/shield_smoke.py
run python3 tests/shield_entry_smoke.py
run python3 tests/idle_ride_smoke.py
run python3 tests/stream_ticket_smoke.py
run python3 tests/key_in_url_smoke.py
run python3 tests/cron_ride_monitor_visible_smoke.py
run python3 tests/cron_backup_heartbeat_smoke.py
run python3 tests/idle_session_smoke.py
run python3 tests/courier_location_smoke.py
run python3 tests/courier_job_geo_smoke.py
run python3 tests/admin_order_override_smoke.py
run python3 tests/shop_delivery_proof_smoke.py
run python3 tests/courier_choose_order_smoke.py
run python3 tests/shop_first_smoke.py
run python3 tests/express_first_smoke.py
run python3 tests/three_wheeler_split_smoke.py
run python3 tests/driver_courier_smoke.py
run python3 tests/driver_topup_ways_smoke.py
run python3 tests/ride_pull_smoke.py
run python3 tests/ride_group_smoke.py
run python3 tests/courier_vehicle_column_smoke.py
run python3 tests/csp_report_smoke.py
run python3 tests/admin_import_smoke.py
run python3 tests/sg_claim_smoke.py
run python3 tests/sg_self_register_smoke.py
run python3 tests/shop_owner_job_smoke.py
run python3 tests/sg_docs_admin_own_smoke.py
run python3 tests/sg_location_smoke.py
run python3 tests/admin_sg_location_smoke.py
run python3 tests/server_errors_smoke.py
run python3 tests/fatal_leak_smoke.py
run python3 tests/item_extras_smoke.py
run python3 tests/sg_owner_menu_smoke.py
run python3 tests/people_register_smoke.py
run python3 tests/phone_book_ride_smoke.py
run python3 tests/customers_admin_smoke.py
run python3 tests/people_admin_smoke.py
run python3 tests/courier_approval_smoke.py
run python3 tests/admin_boards_smoke.py
run python3 tests/business_logic_smoke.py
run python3 tests/shop_business_smoke.py
run python3 tests/open_meter_smoke.py
run python3 tests/ride_dispatch_smoke.py
run python3 tests/ride_offer_smoke.py
run python3 tests/ride_commission_smoke.py
run python3 tests/ride_incentives_smoke.py
run python3 tests/ride_vehicle_types_smoke.py
run python3 tests/ride_wallet_soon_smoke.py
run python3 tests/ride_promo_smoke.py
run python3 tests/customer_promos_smoke.py
run python3 tests/ride_tip_smoke.py
run python3 tests/hub_counts_smoke.py
run python3 tests/hub_content_smoke.py
run python3 tests/legal_smoke.py
run python3 tests/devices_smoke.py
run python3 tests/app_crash_smoke.py
run python3 tests/ride_wallet_status_smoke.py
run python3 tests/app_status_smoke.py
run python3 tests/broadcast_smoke.py
run python3 tests/live_ops_smoke.py
run python3 tests/sos_staff_smoke.py
run python3 tests/driver_docs_smoke.py
run python3 tests/driver_licence_smoke.py
run python3 tests/driver_cash_received_smoke.py
run python3 tests/driver_payout_req_smoke.py
run python3 tests/gps_check_smoke.py
run python3 tests/driver_location_batch_smoke.py
run python3 tests/driver_test_week_smoke.py
run python3 tests/driver_app_state_smoke.py
run python3 tests/support_phone_smoke.py
run python3 tests/ride_sse_once_smoke.py
run python3 tests/ride_statement_smoke.py
run python3 tests/ride_meter_smoke.py
run python3 tests/ride_payments_smoke.py
run python3 tests/ride_offer_price_smoke.py
run python3 tests/ride_request_extra_smoke.py
run python3 tests/ride_trip_extra_smoke.py
run python3 tests/ride_debt_smoke.py
run python3 tests/ride_pin_default_smoke.py
run python3 tests/ride_sms_other_smoke.py
run python3 tests/ride_notify_smoke.py
run python3 tests/ride_history_coords_smoke.py
run python3 tests/ride_hail_link_smoke.py
run python3 tests/ride_lost_item_smoke.py
run python3 tests/ride_change_dropoff_smoke.py
run python3 tests/peak_guard_smoke.py
run python3 tests/request_id_beacon_smoke.py
run python3 tests/post_deploy_check.py "http://127.0.0.1:$PORT" --prefix "" --allow-degraded
run python3 tests/week1_hardening_smoke.py
run python3 tests/stale_assignment_smoke.py
run python3 tests/courier_earnings_smoke.py
run python3 tests/courier_statement_smoke.py
run php tests/pricing_fallback_test.php
run php tests/courier_pay_test.php
run php tests/upload_security_test.php
run php tests/pulse_avg_test.php
run php tests/order_stamps_test.php
run php tests/ratings_report_test.php
run php tests/track_eta_test.php
run php tests/shield_geo_test.php
run php tests/stream_ticket_test.php
run php tests/shop_hours_test.php
run python3 tests/shop_open_hours_smoke.py
run python3 tests/sg_financial_smoke.py
run php tests/money_ledger_test.php
run python3 tests/courier_cash_held_smoke.py
run python3 tests/courier_shop_phone_smoke.py
run python3 tests/courier_problem_smoke.py
run php tests/ride_tip_chapa_test.php
run php tests/ride_commission_test.php
run php tests/ride_incentives_test.php
run php tests/ride_meter_floor_test.php
run php tests/phase3_unit.php
run php tests/etel_code_agent_test.php
run php tests/backup_watch_test.php
run php tests/manual_dispatch_test.php
run php tests/order_cancel_test.php
run php tests/package_orders_test.php
run php tests/audit_agent_test.php
run python3 tests/audit_fixes_smoke.py
run php tests/own_shop_test.php
run php tests/customer_suspend_test.php
run php tests/cron_lock_test.php
run php tests/backup_offsite_test.php
run php tests/integrations_test.php
run php tests/driver_route_test.php
run php tests/courier_route_test.php
run php tests/health_backup_test.php
run php tests/image_orient_test.php
run php tests/expo_push_messages_test.php
run php tests/shop_new_order_test.php
run php tests/etelid_role_verdict_test.php
run php tests/etelid_phone_trust_test.php
run python3 tests/courier_pay_smoke.py
run python3 tests/courier_demand_smoke.py
run python3 tests/ride_demand_heat_smoke.py
run python3 tests/language_choice_smoke.py
run python3 tests/staff_demo_smoke.py
run python3 tests/demo_mask_smoke.py
run python3 tests/notifications_smoke.py
run python3 tests/call_center_book_smoke.py
run python3 tests/admin_dashboard_smoke.py
run python3 tests/admin_orders_smoke.py
run python3 tests/admin_phone_order_smoke.py
run python3 tests/admin_rides_smoke.py
run python3 tests/admin_drivers_smoke.py
run python3 tests/brand_colors_smoke.py
run python3 tests/admin_payments_smoke.py
run python3 tests/receipt_check_smoke.py
run python3 tests/ride_trip_reliability_smoke.py
echo; [ $rc = 0 ] && echo "ALL CHECKS PASSED" || echo "SOME CHECKS FAILED"
exit $rc
