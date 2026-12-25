import assert from 'node:assert/strict';
import { calculateRatingUpdate, getRatingTier } from '../lib/rating';

assert.equal(getRatingTier(0).name, 'Unrated');
assert.equal(getRatingTier(1050).name, 'Bronze');
assert.equal(getRatingTier(1250).name, 'Silver');
assert.equal(getRatingTier(1500).name, 'Gold');
assert.equal(getRatingTier(1750).name, 'Platinum');
assert.equal(getRatingTier(2100).name, 'Diamond');
assert.equal(getRatingTier(2600).name, 'Master');

const win = calculateRatingUpdate({
  currentRating: 1200,
  rank: 1,
  totalParticipants: 10,
  score: 300,
  maxScore: 300,
});
assert.ok(win.delta > 0, `Expected positive delta for rank 1, got ${win.delta}`);
assert.ok(win.newRating > 1200);

const loss = calculateRatingUpdate({
  currentRating: 1600,
  rank: 10,
  totalParticipants: 10,
  score: 0,
  maxScore: 300,
});
assert.ok(loss.delta < 0, `Expected negative delta for last place, got ${loss.delta}`);
assert.ok(loss.newRating >= 800 && loss.newRating < 1600);

const unrated = calculateRatingUpdate({
  currentRating: 0,
  rank: 2,
  totalParticipants: 5,
  score: 200,
  maxScore: 300,
});
assert.ok(unrated.newRating >= 800 && unrated.newRating <= 3500);

console.log('Rating Elo unit tests: ALL PASSED');
