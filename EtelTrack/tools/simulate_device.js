// Pretend to be a vehicle tracker. Use it to test the server before the real hardware is ready.
//   node EtelTrack/tools/simulate_device.js https://your-site/EtelTrack TRK-00001 SECRETKEY [seconds-between-points]
// It drives a small loop around Hawassa and sends one GPS point each interval (default 5 s).
const base = (process.argv[2] || '').replace(/\/$/, ''), id = process.argv[3], key = process.argv[4];
const every = Math.max(1, parseInt(process.argv[5] || '5', 10)) * 1000;
if (!base || !id || !key) { console.log('Usage: node simulate_device.js <base url> <tracker code> <key> [seconds]'); process.exit(1); }
let a = 0;
async function send() {
  a += 0.03;
  const lat = 7.0621 + 0.008 * Math.sin(a), lng = 38.4763 + 0.011 * Math.cos(a);
  const hdg = Math.round(((Math.atan2(Math.cos(a) * -0.011, Math.sin(a) * 0.008) * 180 / Math.PI) + 360) % 360);
  const q = new URLSearchParams({ id, key, lat: lat.toFixed(6), lng: lng.toFixed(6), spd: (35 + 10 * Math.sin(a * 3)).toFixed(1), hdg, ign: 1, bat: 90 });
  try { const r = await fetch(base + '/api/device.php?' + q); console.log(new Date().toLocaleTimeString(), r.status, await r.text()); }
  catch (e) { console.log('send failed:', e.message); }
}
send(); setInterval(send, every);
