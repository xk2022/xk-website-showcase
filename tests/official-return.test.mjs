import test from 'node:test';
import assert from 'node:assert/strict';
import { officialReturns, officialReturnNav } from '../scripts/official-return.mjs';
test('SC-006 fixed official destinations, native same-tab links, no arbitrary redirect',()=>{
 assert.deepEqual(officialReturns.map(x=>x[1]),['https://www.xplorekaleidoscope.com/','https://www.xplorekaleidoscope.com/solutions/','https://www.xplorekaleidoscope.com/quotation/','https://www.xplorekaleidoscope.com/contact/']);
 const html=officialReturnNav('https://evil.invalid/?private=1');
 assert.equal((html.match(/rel="noreferrer"/g)||[]).length,4);
 assert.doesNotMatch(html,/evil|target=|redirect|\?/);
 assert(Object.isFrozen(officialReturns)&&officialReturns.every(Object.isFrozen));
});
