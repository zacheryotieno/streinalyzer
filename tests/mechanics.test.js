/*
 * Automated checks. Run from the project folder with:  node --test
 * Nothing needs installing beyond Node.js 18 or later.
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const M = require("../js/mechanics.js");
const { CASES, compare } = require("../js/validation.js");
const Fringes = require("../js/fringes.js");
const { typeset } = require("../js/format.js");

const near = (actual, expected, tolerance, message) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${message}: expected ${expected}, got ${actual}`);

/* A fixed grid of states that covers every combination of signs. */
const LEVELS = [-120, -35, 0, 20, 90];
const STATES = LEVELS.flatMap((a) => LEVELS.flatMap((b) => LEVELS.map((c) => [a, b, c])));

for (const c of CASES) {
  test(`${c.id} ${c.title}: agrees with the hand calculation`, () => {
    for (const row of compare(c)) {
      assert.ok(row.agrees, `${row.key}: hand ${row.hand}, application ${row.app}`);
    }
  });
}

test("The reported direction always belongs to the major principal stress, with no shear on it", () => {
  for (const [sx, sy, txy] of STATES) {
    const r = M.analyseStress({ sx, sy, txy, theta: 0 });
    if (r.thetaP1 === null) continue;
    const plane = M.rotate(sx, sy, txy, r.thetaP1);
    near(plane.xx, r.s1, 1e-9, `normal stress at thetaP1 for ${[sx, sy, txy]}`);
    near(plane.xy, 0, 1e-9, `shear stress at thetaP1 for ${[sx, sy, txy]}`);
  }
});

test("Maximum shear planes carry +tauMax and -tauMax with the mean normal stress", () => {
  for (const [sx, sy, txy] of STATES) {
    const r = M.analyseStress({ sx, sy, txy, theta: 0 });
    if (r.thetaP1 === null) continue;
    near(M.rotate(sx, sy, txy, r.thetaS1).xy, r.tauMax, 1e-9, "shear at thetaS1");
    near(M.rotate(sx, sy, txy, r.thetaS2).xy, -r.tauMax, 1e-9, "shear at thetaS2");
    near(M.rotate(sx, sy, txy, r.thetaS1).xx, r.mean, 1e-9, "normal stress at thetaS1");
  }
});

test("The sum of the normal stresses is the same on every pair of perpendicular planes", () => {
  for (const [sx, sy, txy] of STATES) {
    for (const theta of [-170, -45, 12.5, 90, 400]) {
      const r = M.analyseStress({ sx, sy, txy, theta });
      near(r.sn + r.snPerp, sx + sy, 1e-9, "first invariant");
    }
  }
});

test("Equal biaxial stress has no unique principal direction and no in-plane shear", () => {
  const r = M.analyseStress({ sx: 60, sy: 60, txy: 0, theta: 37 });
  assert.equal(r.thetaP1, null);
  near(r.tauMax, 0, 0, "maximum in-plane shear");
  near(r.sn, 60, 1e-9, "normal stress on any plane");
  near(r.tauAbs, 30, 1e-9, "absolute maximum shear, out of plane");
});

test("Both rosette types recover the strain state that produced their readings", () => {
  for (const type of ["rectangular", "delta"]) {
    for (const [ex, ey, gxy] of STATES) {
      const [ea, eb, ec] = M.ROSETTES[type].angles.map((angle) => M.gaugeStrain(ex, ey, gxy, angle));
      const r = M.analyseRosette({ type, ea, eb, ec, E: 200, nu: 0.3 });
      near(r.ex, ex, 1e-9, `${type} ex`);
      near(r.ey, ey, 1e-9, `${type} ey`);
      near(r.gxy, gxy, 1e-9, `${type} gxy`);
    }
  }
});

test("Principal stresses from strain match the principal values of the stress components", () => {
  for (const [ea, eb, ec] of STATES) {
    const r = M.analyseRosette({ type: "delta", ea, eb, ec, E: 70, nu: 0.33 });
    const p = M.principal(r.sx, r.sy, r.txy);
    near(p.major, r.s1, 1e-9, "major principal stress");
    near(p.minor, r.s2, 1e-9, "minor principal stress");
    if (r.thetaP1 !== null) near(M.rotate(r.sx, r.sy, r.txy, r.thetaP1).xy, 0, 1e-9, "shear on the principal plane");
  }
});

/* ---------- Photoelastic picture ---------- */

test("Plate with a hole: matches Kirsch's stresses in polar form", () => {
  for (const [sx, sy, txy] of STATES) {
    for (const [r, degrees] of [[1, 0], [1, 37], [1.4, 110], [2.5, 200], [6, 305]]) {
      const phi = (degrees * Math.PI) / 180;
      const q = 1 / (r * r);
      const mean = (sx + sy) / 2;
      const S = ((sx - sy) / 2) * Math.cos(2 * phi) + txy * Math.sin(2 * phi);
      const T = -((sx - sy) / 2) * Math.sin(2 * phi) + txy * Math.cos(2 * phi);
      const radial = mean * (1 - q) + S * (1 - 4 * q + 3 * q * q);
      const hoop = mean * (1 + q) - S * (1 + 3 * q * q);
      const shear = T * (1 + 2 * q - 3 * q * q);
      const p = M.principal(radial, hoop, shear);
      const picture = Fringes.plateDifference({ sx, sy, txy }, r * Math.cos(phi), r * Math.sin(phi));
      near(picture, p.major - p.minor, 1e-9, `state ${[sx, sy, txy]} at r = ${r}, ${degrees} degrees`);
    }
  }
});

test("Plate with a hole: known stress concentrations and undisturbed stress far away", () => {
  const uniaxial = { sx: 100, sy: 0, txy: 0 };
  near(Fringes.plateDifference(uniaxial, 0, 1), 300, 1e-9, "three times the tension beside the hole");
  near(Fringes.plateDifference(uniaxial, 1, 0), 100, 1e-9, "compression of the same size in line with the load");
  near(Fringes.plateDifference({ sx: 60, sy: 60, txy: 0 }, 0.6, 0.8), 120, 1e-9, "twice an equal biaxial tension");
  near(Fringes.plateDifference({ sx: 90, sy: -30, txy: 45 }, 2000, 900), 150, 1e-3, "applied stress difference far away");
});

test("Plate with a hole: a point inside the hole, even its exact centre, takes the value at the edge", () => {
  const state = { sx: 90, sy: -30, txy: 45 };
  near(Fringes.plateDifference(state, 0.3, 0.4), Fringes.plateDifference(state, 0.6, 0.8), 1e-9, "halfway to the edge");
  near(Fringes.plateDifference(state, 0, 0), Fringes.plateDifference(state, 1, 0), 1e-9, "centre of the hole");
});

test("Fringe colours: extinction at whole orders in a dark field, full light with no stress in a light field", () => {
  assert.deepEqual(Fringes.colour(0, false), [0, 0, 0]);
  assert.deepEqual(Fringes.colour(0, true), [255, 255, 255]);
  assert.equal(Fringes.colour(1, false)[1], 0); // green, in which the orders are counted
  assert.equal(Fringes.colour(0.5, false)[1], 255);
});

test("Equations: every fraction and root is built, and no bracket is lost or added", () => {
  const count = (text, character) => text.split(character).length - 1;
  const seen = (html) => html.replace(/<span class="unseen">[^<]*<\/span>/g, "").replace(/<[^>]*>/g, "");
  const equations = CASES.flatMap((c) => [c.purpose, ...c.working]);
  for (const equation of [...equations, "{2(310 − (−200))}/{√{3}}", "√{({(−5) + (−6)}/{2})² + (−7)²}"]) {
    const html = typeset(equation);
    assert.doesNotMatch(html, /[{}]/, `braces left in ${equation}`);
    assert.equal(count(html, 'class="frac"'), count(equation, "}/{"), `fractions in ${equation}`);
    assert.equal(count(html, 'class="root"'), count(equation, "√{"), `roots in ${equation}`);
    for (const bracket of "()[]") assert.equal(count(seen(html), bracket), count(equation, bracket), `${bracket} in ${equation}`);
  }
});
