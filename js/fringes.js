/*
 * fringes.js: the photoelastic colours, and the picture in the page header.
 *
 * A clear plastic model placed between polarising filters shows coloured bands when it is
 * loaded. The colour at a point depends only on the difference between the principal
 * stresses there. This is the stress-optic law:
 *
 *   N = (s1 - s2) / f      N  fringe order at the point
 *                          f  stress difference that produces one fringe
 *
 * Light of each wavelength then passes in proportion to sin^2(pi N) in a dark-field
 * polariscope, or cos^2(pi N) in a light-field one.
 *
 * The colours illustrate the results. No calculated result depends on this file.
 */
const Fringes = (() => {
  /* Three wavelengths, in nanometres, stand in for the red, green and blue of white light.
     Fringe orders are counted in green light. */
  const WAVELENGTHS = [612, 546, 452];
  const GREEN = 546;

  /* Red, green and blue levels, 0 to 255, for a fringe order. */
  function colour(order, lightField) {
    return WAVELENGTHS.map((wavelength) => {
      const passed = Math.sin((Math.PI * order * GREEN) / wavelength) ** 2;
      const intensity = lightField ? 1 - passed : passed;
      return Math.round(255 * intensity ** 0.62); // screens show mid tones too dark without this
    });
  }

  const css = (order, lightField) => `rgb(${colour(order, lightField).join(" ")})`;

  /*
   * Difference between the principal stresses in a wide plate with a round hole, from
   * Kirsch's solution. Far from the hole the stresses are sx, sy and txy. The point (x, y)
   * is measured from the centre of the hole in hole radii.
   */
  function plateDifference({ sx, sy, txy }, x, y) {
    // There is no material inside the hole, so a point there takes the value at the nearest
    // point of the edge. The exact centre is equally near to all of them and takes (1, 0).
    const r = Math.sqrt(x * x + y * y);
    if (r < 1) [x, y] = r > 0 ? [x / r, y / r] : [1, 0];

    const q = 1 / (x * x + y * y); // (hole radius / distance) squared
    const cos2 = (x * x - y * y) * q;
    const sin2 = 2 * x * y * q;
    const mean = (sx + sy) / 2;
    const half = (sx - sy) / 2;
    const radialMinusHoop = -2 * mean * q + (half * cos2 + txy * sin2) * (2 - 4 * q + 6 * q * q);
    const shear = (txy * cos2 - half * sin2) * (1 + 2 * q - 3 * q * q);
    return Math.sqrt(radialMinusHoop ** 2 + 4 * shear ** 2); // diameter of the Mohr's circle at this point
  }

  /* Stress per fringe: a round number that gives a clear set of bands for this state. */
  function stressPerFringe({ s1, s2 }) {
    const atHole = Math.max(Math.abs(3 * s1 - s2), Math.abs(3 * s2 - s1)); // greatest stress on the hole edge
    if (atHole === 0) return 1;
    const wanted = atHole / 5;
    const power = 10 ** Math.floor(Math.log10(wanted));
    return [1, 1.5, 2, 3, 5, 7.5, 10].map((m) => m * power).find((step) => step >= wanted * (1 - 1e-9));
  }

  /* Colours are looked up in a table, because working one out for every point would be slow. */
  const PER_FRINGE = 400;
  const makeTable = (lightField) =>
    Array.from({ length: 8 * PER_FRINGE }, (_, i) => colour(i / PER_FRINGE, lightField));
  const tables = {};

  /* Position and radius of the hole in a picture of the given size, in pixels. It sits right
     of centre in the wide header picture and in the middle of a square one. */
  const holeIn = (width, height) =>
    width > 2 * height
      ? { x: width * 0.58, y: height * 0.5, r: height * 0.27 }
      : { x: width * 0.5, y: height * 0.5, r: height * 0.34 };

  /*
   * The disc in the hole stands for the plate before the hole was made. The applied stresses
   * are the same everywhere in it, so it has one even colour. Arrows along the principal
   * directions point outward for tension and inward for compression. The greater stress has
   * the longer arrows.
   */
  function drawDisc(pen, hole, { major, minor, angle1 }, perStress, lightField) {
    const [red, green, blue] = colour((major - minor) * perStress, lightField);
    const brightness = 0.2126 * (red / 255) ** 2.2 + 0.7152 * (green / 255) ** 2.2 + 0.0722 * (blue / 255) ** 2.2;
    const greatest = Math.max(Math.abs(major), Math.abs(minor));

    pen.save();
    pen.translate(hole.x, hole.y);
    pen.scale(hole.r, hole.r); // from here on, lengths are in hole radii
    pen.beginPath();
    pen.arc(0, 0, 0.94, 0, 2 * Math.PI);
    pen.fillStyle = `rgb(${red} ${green} ${blue})`;
    pen.fill();

    pen.strokeStyle = pen.fillStyle = brightness > 0.18 ? "#000" : "#fff"; // whichever stands out more
    pen.lineWidth = 0.065;
    pen.rotate((-(angle1 || 0) * Math.PI) / 180); // minus, because y runs downward on a screen
    for (const stress of [major, minor]) {
      const reach = 0.42 + (0.36 * Math.abs(stress)) / greatest;
      const [tail, tip] = stress > 0 ? [0.13, reach] : [reach, 0.13];
      const neck = tip - 0.21 * Math.sign(tip - tail);
      for (let side = 0; side < 2 && Math.abs(stress) > 0.01 * greatest; side++) {
        pen.beginPath();
        pen.moveTo(tail, 0);
        pen.lineTo(neck, 0);
        pen.stroke();
        pen.beginPath();
        pen.moveTo(tip, 0);
        pen.lineTo(neck, 0.11);
        pen.lineTo(neck, -0.11);
        pen.fill();
        pen.rotate(Math.PI); // the same arrow on the opposite side
      }
      pen.rotate(Math.PI / 2); // on to the minor direction
    }
    pen.restore();
  }

  /* Paints the plate on a canvas. `perStress` is the number of fringes per MPa, and `principal`
     holds the principal stresses of the state. */
  function drawPlate(canvas, state, principal, perStress, lightField) {
    const { width, height } = canvas.getBoundingClientRect();
    if (!width) return;
    const sharpness = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * sharpness);
    canvas.height = Math.round(height * sharpness);
    if (!tables[lightField]) tables[lightField] = makeTable(lightField);
    const table = tables[lightField];

    // The fringes vary smoothly, so one value for every 2 x 2 pixels is enough.
    const cell = 2;
    const [columns, rows] = [Math.ceil(width / cell), Math.ceil(height / cell)];
    const hole = holeIn(width, height);
    const image = new ImageData(columns, rows);
    for (let j = 0, k = 0; j < rows; j++) {
      for (let i = 0; i < columns; i++, k += 4) {
        const x = ((i + 0.5) * cell - hole.x) / hole.r;
        const y = (hole.y - (j + 0.5) * cell) / hole.r;
        const order = plateDifference(state, x, y) * perStress;
        const [red, green, blue] = table[Math.min(table.length - 1, Math.round(order * PER_FRINGE))];
        image.data[k] = red;
        image.data[k + 1] = green;
        image.data[k + 2] = blue;
        image.data[k + 3] = 255;
      }
    }
    const small = document.createElement("canvas");
    [small.width, small.height] = [columns, rows];
    small.getContext("2d").putImageData(image, 0, 0);

    const pen = canvas.getContext("2d");
    pen.scale(sharpness, sharpness);
    pen.imageSmoothingQuality = "high";
    pen.drawImage(small, 0, 0, columns * cell, rows * cell);
    pen.beginPath();
    pen.arc(hole.x, hole.y, hole.r, 0, 2 * Math.PI);
    pen.fillStyle = lightField ? "#fff" : "#000"; // no plastic here, so the bare field shows
    pen.fill();
    drawDisc(pen, hole, principal, perStress, lightField);
  }

  /* Stress difference under a pixel of the picture, or null inside the hole. */
  function readPlate(canvas, state, px, py) {
    const { width, height } = canvas.getBoundingClientRect();
    const hole = holeIn(width, height);
    const [x, y] = [(px - hole.x) / hole.r, (hole.y - py) / hole.r];
    return x * x + y * y < 1 ? null : plateDifference(state, x, y);
  }

  return { colour, css, plateDifference, stressPerFringe, drawPlate, readPlate };
})();

if (typeof module !== "undefined") module.exports = Fringes;
