/*
 * mechanics.js: every stress and strain equation the application uses.
 *
 * These functions know nothing about the page, so exactly the same code runs behind
 * the calculator, the Validation tab and the automated tests.
 *
 * Units            stress MPa, strain microstrain (1e-6), Young's modulus GPa, angle degrees
 * Normal stress    positive in tension
 * Shear stress     txy is positive when it acts in +y on the face whose outward normal is +x
 * Shear strain     gxy is the engineering shear strain, positive with positive txy
 * Angles           positive anticlockwise from the x axis
 */
const Mechanics = (() => {
  const toRad = (degrees) => (degrees * Math.PI) / 180;
  const toDeg = (radians) => (radians * 180) / Math.PI;

  /* A direction and the same direction turned by 180 degrees are one line in space,
     so every direction is reported once, in the range -90 < angle <= 90. */
  function foldAngle(angle) {
    const a = ((angle % 180) + 180) % 180;
    return a > 90 ? a - 180 : a;
  }

  /*
   * Principal values and directions of a symmetric 2D tensor [[xx, xy], [xy, yy]].
   *
   * Stress and strain obey the same transformation law, so both use this function:
   *   stress  xy = txy
   *   strain  xy = gxy / 2, because tensor shear strain is half the engineering value
   */
  function principal(xx, yy, xy) {
    const centre = (xx + yy) / 2;
    const half = (xx - yy) / 2;
    const radius = Math.hypot(half, xy);

    // When the circle shrinks to a point there is no in-plane shear and every direction
    // is principal, so no single angle can be reported.
    const largest = Math.max(Math.abs(xx), Math.abs(yy), Math.abs(xy));
    if (radius <= 1e-9 * largest) {
      return { centre, radius: 0, major: centre, minor: centre, angle1: null, angle2: null };
    }

    // atan2 uses the signs of both arguments, so angle1 always belongs to the larger
    // (major) value. A plain arctan(2xy / (xx - yy)) can return the minor direction
    // instead, and divides by zero when xx = yy.
    const angle1 = foldAngle(toDeg(Math.atan2(xy, half)) / 2);
    return {
      centre,
      radius,
      major: centre + radius,
      minor: centre - radius,
      angle1,
      angle2: foldAngle(angle1 + 90),
    };
  }

  /* Components of the same tensor on axes x'y' turned anticlockwise by theta. */
  function rotate(xx, yy, xy, theta) {
    const centre = (xx + yy) / 2;
    const half = (xx - yy) / 2;
    const c = Math.cos(toRad(2 * theta));
    const s = Math.sin(toRad(2 * theta));
    return {
      xx: centre + half * c + xy * s,
      yy: centre - half * c - xy * s,
      xy: -half * s + xy * c,
    };
  }

  /* Part 1: two-dimensional stress state and one selected plane. */
  function analyseStress({ sx, sy, txy, theta }) {
    const p = principal(sx, sy, txy);
    const plane = rotate(sx, sy, txy, theta);
    const unique = p.angle1 !== null;
    return {
      mean: p.centre,
      radius: p.radius,
      s1: p.major,
      s2: p.minor,
      thetaP1: p.angle1,
      thetaP2: p.angle2,
      tauMax: p.radius,
      // Maximum shear acts 45 degrees from the principal planes.
      thetaS1: unique ? foldAngle(p.angle1 - 45) : null, // shear here is +tauMax
      thetaS2: unique ? foldAngle(p.angle1 + 45) : null, // shear here is -tauMax
      sn: plane.xx, // normal stress on the selected plane (x' face)
      tn: plane.xy, // shear stress on the selected plane (x' face)
      snPerp: plane.yy, // normal stress on the y' face
      // Largest shear on any plane in 3D, with the third principal stress equal to zero.
      tauAbs: Math.max(Math.abs(p.major), Math.abs(p.minor), p.major - p.minor) / 2,
    };
  }

  /*
   * Rosette reduction. Each formula is the strain transformation equation
   *   e(angle) = ex cos^2(angle) + ey sin^2(angle) + gxy sin(angle) cos(angle)
   * written once per gauge and solved for ex, ey and gxy. Gauge a lies along x.
   */
  const ROSETTES = {
    rectangular: {
      name: "Rectangular",
      angles: [0, 45, 90],
      reduce: (a, b, c) => ({ ex: a, ey: c, gxy: 2 * b - a - c }),
    },
    delta: {
      name: "Delta",
      angles: [0, 60, 120],
      reduce: (a, b, c) => ({
        ex: a,
        ey: (2 * b + 2 * c - a) / 3,
        gxy: (2 * (b - c)) / Math.sqrt(3),
      }),
    },
  };

  /* Part 2: strain rosette on an isotropic, linear elastic surface in plane stress. */
  function analyseRosette({ type, ea, eb, ec, E, nu }) {
    const { ex, ey, gxy } = ROSETTES[type].reduce(ea, eb, ec);
    const p = principal(ex, ey, gxy / 2);

    // Hooke's law for plane stress. GPa x microstrain = 1e9 x 1e-6 Pa = 1e-3 MPa.
    const k = (1e-3 * E) / (1 - nu * nu);
    const G = E / (2 * (1 + nu));
    return {
      ex,
      ey,
      gxy,
      mean: p.centre,
      radius: p.radius,
      e1: p.major,
      e2: p.minor,
      thetaP1: p.angle1, // also the direction of s1, because the material is isotropic
      thetaP2: p.angle2,
      gMax: 2 * p.radius,
      s1: k * (p.major + nu * p.minor),
      s2: k * (p.minor + nu * p.major),
      sx: k * (ex + nu * ey),
      sy: k * (ey + nu * ex),
      txy: 1e-3 * G * gxy,
      G,
    };
  }

  /* Strain that a gauge at the given angle would read. Used to check a reduction. */
  function gaugeStrain(ex, ey, gxy, angle) {
    return rotate(ex, ey, gxy / 2, angle).xx;
  }

  return { ROSETTES, foldAngle, principal, rotate, analyseStress, analyseRosette, gaugeStrain };
})();

if (typeof module !== "undefined") module.exports = Mechanics;
