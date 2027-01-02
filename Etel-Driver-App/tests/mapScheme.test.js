// Run: node --test tests/mapScheme.test.js. Google's map follows the PHONE's dark mode unless told otherwise, and then the app's light
// screens have dark words on a dark map. The app's own switch picks the colours (customMapStyle), so the base map is always the light one.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');

for (const f of ['src/courier/CourierHomeMap.tsx', 'src/driver/HomeMap.tsx']) {
  test(f + ' does not follow the phone\'s dark mode', () => {
    assert.match(fs.readFileSync(require.resolve('../' + f), 'utf8'), /userInterfaceStyle="light"/);
  });
}
