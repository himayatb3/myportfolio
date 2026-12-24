/*
  Film map: where everyone is at a given point in the scroll.
  p runs from 0 (top of the page) to 1 (bottom). No DOM in here, so it can be tested with Node.
*/
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FilmMap = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const ENTER = 0.04;    // he has walked on and the camera starts to follow
  const BOARD = 0.22;    // he steps into the aeroplane in Srinagar
  const LAND = 0.32;     // he steps out in Dubai
  const SIT = 0.86;      // he reaches the bench
  const ANCHOR = 0.35;   // where he stands on screen while the camera follows (0 left, 1 right)
  const KASHMIR = 3400;  // walking distance in drawing units; he is about 235 units tall
  const DUBAI = 8600;

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  function stateAt(p, direction) {
    p = clamp(p, 0, 1);
    const set = p < BOARD ? 'kashmir' : p < LAND ? 'flight' : 'dubai';
    const pose = set === 'flight' ? 'fly' : p >= SIT ? 'sit' : 'walk';
    const facing = pose === 'walk' && direction < 0 ? -1 : 1;
    const x = p < ENTER ? -0.15 + (ANCHOR + 0.15) * (p / ENTER) : ANCHOR;
    const walked = p < LAND
      ? KASHMIR * clamp((p - ENTER) / (BOARD - ENTER), 0, 1)
      : DUBAI * clamp((p - LAND) / (SIT - LAND), 0, 1);
    return { set, pose, facing, x, walked };
  }

  return { stateAt, ENTER, BOARD, LAND, SIT, ANCHOR, KASHMIR, DUBAI };
});
