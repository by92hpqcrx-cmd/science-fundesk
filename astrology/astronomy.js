"use strict";

const Degrees = Math.PI / 180;
const Day = 86400000;
const wrap = angle => (angle % 360 + 360) % 360;
const sin = angle => Math.sin(angle * Degrees);
const cos = angle => Math.cos(angle * Degrees);
const julianDate = utc => utc / Day + 2440587.5;

// Meeus, Astronomical Algorithms, 2nd ed., ch. 25 and 47.
// Lunar longitude terms are in millionths of a degree.
const longitudeTerms = [
  [0, 0, 1, 0, 6288774],
  [2, 0, -1, 0, 1274027],
  [2, 0, 0, 0, 658314],
  [0, 0, 2, 0, 213618],
  [0, 1, 0, 0, -185116],
  [0, 0, 0, 2, -114332],
  [2, 0, -2, 0, 58793],
  [2, -1, -1, 0, 57066],
  [2, 0, 1, 0, 53322],
  [2, -1, 0, 0, 45758],
  [0, 1, -1, 0, -40923],
  [1, 0, 0, 0, -34720],
  [0, 1, 1, 0, -30383],
  [2, 0, 0, -2, 15327],
  [0, 0, 1, 2, -12528],
  [0, 0, 1, -2, 10980],
  [4, 0, -1, 0, 10675],
  [0, 0, 3, 0, 10034],
  [4, 0, -2, 0, 8548],
  [2, 1, -1, 0, -7888],
  [2, 1, 0, 0, -6766],
  [1, 0, -1, 0, -5163],
  [1, 1, 0, 0, 4987],
  [2, -1, 1, 0, 4036],
  [2, 0, 2, 0, 3994],
  [4, 0, 0, 0, 3861],
  [2, 0, -3, 0, 3665],
  [0, 1, -2, 0, -2689],
  [2, 0, -1, 2, -2602],
  [2, -1, -2, 0, 2390],
  [1, 0, 1, 0, -2348],
  [2, -2, 0, 0, 2236],
  [0, 1, 2, 0, -2120],
  [0, 2, 0, 0, -2069],
  [2, -2, -1, 0, 2048],
  [2, 0, 1, -2, -1773],
  [2, 0, 0, 2, -1595],
  [4, -1, -1, 0, 1215],
  [0, 0, 2, 2, -1110],
  [3, 0, -1, 0, -892],
  [2, 1, 1, 0, -810],
  [4, -1, -2, 0, 759],
  [0, 2, -1, 0, -713],
  [2, 2, -1, 0, -700],
  [2, 1, -2, 0, 691],
  [2, -1, 0, -2, 596],
  [4, 0, 1, 0, 549],
  [0, 0, 4, 0, 537],
  [4, -1, 0, 0, 520],
  [1, 0, -2, 0, -487],
  [2, 1, 0, -2, -399],
  [0, 0, 2, -2, -381],
  [1, 1, 1, 0, 351],
  [3, 0, -2, 0, -340],
  [4, 0, -3, 0, 330],
  [2, -1, 2, 0, 327],
  [0, 2, 1, 0, -323],
  [1, 1, -1, 0, 299],
  [2, 0, 3, 0, 294]
];

function eclipticPositions(utc) {
  // An approximate TT–UTC correction suffices for these sign estimates.
  const t = (julianDate(utc + 60000) - 2451545) / 36525;
  const sunMean = wrap(280.46646 + t * (36000.76983 + .0003032 * t));
  const sunAnomaly = wrap(357.5291092 + t * (35999.0502909 + t * (-.0001536 + t / 24490000)));
  const center = (1.914602 - t * (.004817 + .000014 * t)) * sin(sunAnomaly)
    + (.019993 - .000101 * t) * sin(2 * sunAnomaly) + .000289 * sin(3 * sunAnomaly);
  const node = 125.04 - 1934.136 * t;
  const sun = wrap(sunMean + center - .00569 - .00478 * sin(node));

  const moonMean = wrap(218.3164477 + t * (481267.88123421 + t * (-.0015786 + t * (1 / 538841 - t / 65194000))));
  const elongation = wrap(297.8501921 + t * (445267.1114034 + t * (-.0018819 + t * (1 / 545868 - t / 113065000))));
  const anomaly = wrap(134.9633964 + t * (477198.8675055 + t * (.0087414 + t * (1 / 69699 - t / 14712000))));
  const latitudeArg = wrap(93.272095 + t * (483202.0175233 + t * (-.0036539 + t * (-1 / 3526000 + t / 863310000))));
  const eccentricity = 1 - t * (.002516 + .0000074 * t);
  let lunarCorrection = 0;
  for (const [d, m, mp, f, amplitude] of longitudeTerms) {
    lunarCorrection += amplitude * eccentricity ** Math.abs(m)
      * sin(d * elongation + m * sunAnomaly + mp * anomaly + f * latitudeArg);
  }
  lunarCorrection += 3958 * sin(119.75 + 131.849 * t)
    + 1962 * sin(moonMean - latitudeArg) + 318 * sin(53.09 + 479264.29 * t);
  return { sun, moon: wrap(moonMean + lunarCorrection / 1e6 - .00478 * sin(node)) };
}

function ascendant(utc, latitude, longitude) {
  const days = julianDate(utc) - 2451545;
  const t = days / 36525;
  const obliquity = 23.439291 - t * (.0130042 + t * (.000000164 - .000000504 * t));
  const sidereal = wrap(280.46061837 + 360.98564736629 * days + t * t * (.000387933 - t / 38710000) + longitude);
  // The ecliptic and horizon intersect twice. Select the point moving above the horizon.
  const x = -(sin(sidereal) * cos(obliquity) + Math.tan(latitude * Degrees) * sin(obliquity));
  const y = cos(sidereal);
  const easternProjection = -sin(sidereal) * x + cos(sidereal) * cos(obliquity) * y;
  if (Math.abs(easternProjection) < 1e-9) return null;
  return wrap(Math.atan2(y, x) / Degrees + (easternProjection < 0 ? 180 : 0));
}

function possibleSigns(start, end, tolerance) {
  // Over one civil day the Sun and Moon advance through less than one sign.
  const lower = Math.floor((start - tolerance) / 30);
  const upper = Math.floor((start + wrap(end - start) + tolerance) / 30);
  return Array.from({length: upper - lower + 1}, (_, step) => (lower + step + 12) % 12);
}
