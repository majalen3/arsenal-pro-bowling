import test from 'node:test';
import assert from 'node:assert/strict';
import { shareText, smsHref } from '../../js/cc/nightsheet.js';

test('share text scores series only, no health', () => {
  const sheet = { date:'2027-01-02', series:558, average:186, n:3,
    games:[{game:1,score:186,complete:true},{game:2,score:190,complete:true},{game:3,score:182,complete:true}],
    notes:[{text:'secret note'}], health:{steps:5000,heartRate:120} };
  const t = shareText(sheet);
  assert.match(t, /Game 1: 186/); assert.match(t, /Series 558/);
  assert.doesNotMatch(t, /steps|heart|secret|5000|120/i);
});
test('example labeled, empty blank', () => {
  assert.match(shareText({games:[{game:1,score:186,complete:true}],average:186}, {example:true}), /Example/);
  assert.equal(shareText({games:[]}), '');
  assert.equal(shareText(null), '');
});
test('sms fallback prefilled only', () => {
  assert.equal(smsHref('a b\nc'), 'sms:?&body=a%20b%0Ac');
});
