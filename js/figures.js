/*
 * figures.js: draws the figures as SVG text.
 *
 * Each function takes the size of the drawing area and the values to show, and returns
 * the markup together with the positions the page needs for dragging. The stresses and
 * strains drawn here are worked out in mechanics.js.
 *
 * Screen angles are measured anticlockwise from the horizontal, like angles on the element.
 */
const Figures = (() => {
  const { num, short, svgSymbol, svgTypeset } = Format;
  const rad = (angle) => (angle * Math.PI) / 180;
  const deg = (angle) => (angle * 180) / Math.PI;
  const f = (v) => v.toFixed(1);
  const NARROW = 400; // below this width, in pixels, labels are packed closer to keep the drawing large

  /* ---------- Small drawing helpers ---------- */

  /* Point at radius r and screen angle a. SVG measures y downward, hence the minus sign. */
  const polar = (cx, cy, r, a) => [cx + r * Math.cos(rad(a)), cy - r * Math.sin(rad(a))];

  const line = ([x1, y1], [x2, y2], cls) =>
    `<line class="${cls}" x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}"/>`;

  const disc = ([x, y], r, cls) => `<circle class="${cls}" cx="${f(x)}" cy="${f(y)}" r="${f(r)}"/>`;

  const text = ([x, y], content, cls = "", anchor = "middle") =>
    `<text class="${cls}" x="${f(x)}" y="${f(y)}" text-anchor="${anchor}">${content}</text>`;

  /* Triangle with its tip at `to`, pointing away from `from`. */
  function head([x1, y1], [x2, y2], cls, size = 9) {
    const a = Math.atan2(y2 - y1, x2 - x1);
    const corner = (side) => {
      const x = x2 - size * Math.cos(a) - side * size * 0.38 * Math.sin(a);
      const y = y2 - size * Math.sin(a) + side * size * 0.38 * Math.cos(a);
      return `${f(x)} ${f(y)}`;
    };
    return `<path class="${cls} head" d="M${f(x2)} ${f(y2)}L${corner(1)}L${corner(-1)}Z"/>`;
  }

  /* The same shape drawn twice, first wider in the background colour, so that it stays
     readable on top of the fringe colours. `shape` draws it with the class it is given. */
  const cased = (shape, cls) => shape(`casing ${cls}`) + shape(cls);

  /* The shaft stops inside the head so that the tip stays sharp. */
  function arrow(from, to, cls) {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const k = Math.max(0, (length - 6) / length);
    const neck = [from[0] + k * (to[0] - from[0]), from[1] + k * (to[1] - from[1])];
    return line(from, neck, cls) + head(from, to, cls);
  }

  /* Arc from screen angle a through `sweep` degrees, drawn as short straight pieces. */
  function arc(cx, cy, r, a, sweep, cls, withHead = false) {
    const pieces = Math.max(2, Math.ceil(Math.abs(sweep) / 3));
    const points = Array.from({ length: pieces + 1 }, (_, i) => polar(cx, cy, r, a + (sweep * i) / pieces));
    const path = `<path class="${cls}" d="M${points.map(([x, y]) => `${f(x)} ${f(y)}`).join("L")}"/>`;
    if (!withHead || rad(Math.abs(sweep)) * r < 10) return path; // too short for a head
    const back = a + sweep - Math.sign(sweep) * deg(8 / r);
    return path + head(polar(cx, cy, r, back), points[pieces], cls, 8);
  }

  /* Lettered balloon, the way parts are identified on an engineering drawing. */
  const balloon = ([x, y], letter, cls, r = 12) =>
    `<g class="balloon ${cls}">${disc([x, y], r, "")}${text([x, y + 5], letter, "")}</g>`;

  /* Smallest of 1, 2 or 5 times a power of ten that is at least `minimum`. */
  function niceStep(minimum) {
    const power = 10 ** Math.floor(Math.log10(minimum));
    return [1, 2, 5, 10].map((m) => m * power).find((s) => s >= minimum * (1 - 1e-9));
  }

  /*
   * Lines of a squared-paper grid across one axis, from pixel `first` to pixel `last`.
   * `origin` is the pixel where the value is zero. Each step is split into five, or into
   * four when it begins with a 2, and only the full steps are numbered.
   */
  function gridLines(first, last, origin, scale, step) {
    const parts = /^2/.test(step.toExponential()) ? 4 : 5;
    const spacing = (step * scale) / parts;
    const lines = [];
    for (let k = Math.ceil((first - origin) / spacing); origin + k * spacing <= last; k++) {
      lines.push({ position: origin + k * spacing, value: (k * step) / parts, numbered: k % parts === 0 });
    }
    return lines;
  }

  /* ---------- Mohr's circle, for stress or for strain ---------- */

  /*
   * d.centre, d.radius   the circle
   * d.frame              { centre, radius } of the circle that the axes are scaled to fit
   * d.shade              colour at a fraction of the radius, from 0 at the centre to 1
   * d.id                 name for this circle's colour gradient
   * d.angle1             direction of the major principal value, or null when there is none
   * d.shearDown          true plots positive shear downward, so that a turn on the circle has
   *                      the same sense as the turn of the element
   * d.names              symbols for the major, minor and largest shear values
   * d.axes               axis titles
   * d.marks              points to letter: { letter, at: [normal, shear], cls }
   * d.diameters          pairs of points joined through the centre: { from, to, cls }
   * d.selected           optional plane: { at: [normal, shear], theta }
   */
  function mohr(W, H, d) {
    const down = d.shearDown ? 1 : -1;
    const narrow = W < NARROW;
    const show = (value) => short(value, narrow ? 4 : 5);

    // Keep the origin in view unless that would make the circle very small.
    const { centre: middle, radius: R } = d.frame;
    let [low, high] = [middle - R, middle + R];
    if (Math.abs(middle) < 3.5 * R) [low, high] = [Math.min(low, 0), Math.max(high, 0)];

    // Plotting area, with a left margin wide enough for the longest number on the axis.
    const widest = num(Math.max(Math.abs(low), Math.abs(high)), 0).length + 1;
    const box = { left: Math.max(narrow ? 50 : 58, 8.3 * widest + 12), right: W - 12, top: 32, bottom: H - 50 };
    const roomX = narrow ? 42 : 76; // beside the circle, for the principal values
    const roomY = 36; // above and below it, for the maximum shear

    // One scale for both axes, otherwise the circle would not be round.
    const scale = Math.min(
      (box.right - box.left - 2 * roomX) / (high - low),
      (box.bottom - box.top - 2 * roomY) / (2 * R)
    );
    const x0 = (box.left + box.right) / 2 - (scale * (low + high)) / 2;
    const y0 = (box.top + box.bottom) / 2;
    const place = ([normal, shear]) => [x0 + scale * normal, y0 + down * scale * shear];

    // Grid with the same step along both axes, wide enough apart for the numbers to fit.
    const step = niceStep(Math.max(50, 8.5 * widest + 10) / scale);
    const places = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
    const columns = gridLines(box.left, box.right, x0, scale, step);
    const rows = gridLines(box.top, box.bottom, y0, scale, step);
    let out = "";
    for (const numbered of [false, true]) {
      const cls = numbered ? "grid" : "grid fine";
      for (const c of columns) if (c.numbered === numbered) out += line([c.position, box.top], [c.position, box.bottom], cls);
      for (const w of rows) if (w.numbered === numbered) out += line([box.left, w.position], [box.right, w.position], cls);
    }
    for (const c of columns.filter((c) => c.numbered)) {
      const label = num(c.value, places);
      if (c.position + 4.5 * label.length < W) out += text([c.position, box.bottom + 18], label, "tick");
    }
    for (const w of rows.filter((w) => w.numbered)) {
      out += text([box.left - 8, w.position + 4.5], num(down * w.value, places), "tick", "end");
    }

    // The two axes and their titles.
    if (x0 >= box.left && x0 <= box.right) out += line([x0, box.top], [x0, box.bottom], "axis");
    out += arrow([box.left, y0], [box.right, y0], "axis");
    out += text([4, 16], svgTypeset(d.axes.shear), "title", "start");
    out += text([box.right, H - 9], svgTypeset(d.axes.normal), "title", "end");

    const centre = place([d.centre, 0]);
    const [cx, cy] = centre;
    const r = scale * d.radius;
    if (d.radius === 0) {
      out += disc(centre, 5, "dot") + text([cx, cy - 32], "The circle is a single point:", "halo");
      out += text([cx, cy - 14], "there is no in-plane shear.", "halo");
      return { markup: out, cx, cy, r, down, handle: null };
    }

    // The distance of a point from C is the shear stress there, so each ring of the disc has
    // the colour that a model carrying that much shear would show.
    const stops = Array.from({ length: 61 }, (_, i) => `<stop offset="${(i / 60).toFixed(4)}" stop-color="${d.shade(i / 60)}"/>`);
    out += `<defs><radialGradient id="${d.id}">${stops.join("")}</radialGradient></defs>`;
    out += `<circle class="circle" cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fill="url(#${d.id})"/>`;
    out += line([Math.max(box.left, cx - r), cy], [Math.min(box.right, cx + r), cy], "axis inside");

    // Crosshair from the selected plane to both axes.
    const picked = d.selected && place(d.selected.at);
    if (picked) {
      out += cased((cls) => line(picked, [picked[0], box.bottom], cls) + line(picked, [box.left, picked[1]], cls), "cross");
    }
    for (const { from, to, cls } of d.diameters) out += cased((c) => line(place(from), place(to), c), cls);

    // Angles are doubled on the circle and are measured from X, the x face (plane angle 0).
    const startAngle = -down * 2 * d.angle1;
    let labels = "";
    if (d.selected) {
      const turns = [
        { angle: d.angle1, radius: r * 0.58, symbol: "2θ_p1", halfWidth: 17, cls: "" },
        { angle: d.selected.theta, radius: r * 0.27, symbol: "2θ", halfWidth: 11, cls: "plane" },
      ];
      turns.forEach(({ angle, radius, symbol, halfWidth, cls }, i) => {
        labels += text([box.right, box.top + 14 + 21 * i], svgSymbol(symbol, `= ${num(2 * angle)}°`), "halo", "end");
        const sweep = down * 2 * angle;
        if (Math.abs(sweep) < 2) return;
        const half = startAngle + sweep / 2;
        const reach = radius + 9 + halfWidth * Math.abs(Math.cos(rad(half))) + 7 * Math.abs(Math.sin(rad(half)));
        const [x, y] = polar(cx, cy, reach, half);
        out += cased((c) => arc(cx, cy, radius, startAngle, sweep, c, true), `angle ${cls}`);
        if (Math.abs(rad(sweep)) * radius > 20) labels += text([x, y + 5], svgSymbol(symbol), "halo");
      });
    }

    // Principal values on the axis, largest shear at the ends of the vertical diameter.
    const major = place([d.centre + d.radius, 0]);
    const minor = place([d.centre - d.radius, 0]);
    const peak = place([d.centre, d.radius]);
    const trough = place([d.centre, -d.radius]);
    const outside = (y) => (y > cy ? y + 29 : y - 18);
    out += [centre, major, minor, peak, trough].map((p) => disc(p, 3.5, "dot")).join("");
    labels += text([cx - 11, cy + 19], "C", "halo");
    labels += text([major[0] + 16, cy - 8], svgSymbol(d.names.major), "halo strong", "start");
    labels += text([minor[0] - 16, cy - 8], svgSymbol(d.names.minor), "halo strong", "end");
    // The values stand below the axis: beside a balloon on it, or underneath one when space is short.
    const drop = narrow ? 27 : 18;
    labels += narrow
      ? text([W - 2, cy + drop], show(d.centre + d.radius), "halo strong", "end")
      : text([major[0] + 16, cy + drop], show(d.centre + d.radius), "halo strong", "start");
    labels += text([minor[0] - (narrow ? 14 : 16), cy + drop], show(d.centre - d.radius), "halo strong", "end");
    labels += text([cx, outside(peak[1])], svgSymbol(d.names.peak, `= ${show(d.radius)}`), "halo strong");
    labels += text([cx, outside(trough[1])], show(-d.radius), "halo quiet");
    out += labels;

    for (const m of d.marks) out += balloon(place(m.at), m.letter, m.cls);

    // Read-out of the selected plane on both axes.
    if (picked) {
      const [normal, shear] = d.selected.at.map(show);
      const width = (label) => Math.max(box.left, 8.5 * label.length + (narrow ? 4 : 10));
      const tag = (x, y, label) =>
        `<rect class="tag" x="${f(x - width(label) / 2)}" y="${f(y - 11)}" width="${f(width(label))}" height="22"/>` +
        text([x, y + 5], label, "tag-text");
      out += tag(picked[0], box.bottom + 13, normal) + tag(width(shear) / 2, picked[1], shear);
    }
    return { markup: out, cx, cy, r, down, handle: picked };
  }

  /* ---------- Graduated ring, like the rotary stage that holds a specimen ---------- */

  function ring(cx, cy, r) {
    let out = disc([cx, cy], r, "ring");
    for (let a = 0; a < 360; a += 5) {
      const length = a % 45 === 0 ? 12 : a % 15 === 0 ? 8 : 4;
      out += line(polar(cx, cy, r, a), polar(cx, cy, r - length, a), "tick-mark");
    }
    return out;
  }

  /* Text outside the ring, far enough out to clear a balloon sitting on it at any angle. */
  function ringLabel(cx, cy, r, a, content, cls, halfWidth) {
    const [x, y] = polar(cx, cy, r + 17 + halfWidth * Math.abs(Math.cos(rad(a))) + 5 * Math.abs(Math.sin(rad(a))), a);
    return text([x, y + 5], content, cls);
  }

  /*
   * Stresses on a square element, in axes fixed to the element with y' upward.
   * Tension points away from the face and compression towards it. Positive shear acts
   * in +y' on the +x' face and in +x' on the +y' face, and reverses on the opposite faces.
   */
  function faceArrows({ half, sn, snPerp, tn, length }) {
    const gap = half + 16;
    const side = half + 9;
    const reach = half * 0.72 * Math.sign(tn);
    let out = "";
    for (const end of [1, -1]) {
      const [near1, far1] = [end * gap, end * (gap + length(sn))];
      const [near2, far2] = [end * gap, end * (gap + length(snPerp))];
      if (length(sn)) out += sn > 0 ? arrow([near1, 0], [far1, 0], "x-face") : arrow([far1, 0], [near1, 0], "x-face");
      if (length(snPerp)) out += snPerp > 0 ? arrow([0, near2], [0, far2], "y-face") : arrow([0, far2], [0, near2], "y-face");
      if (length(tn)) {
        out += arrow([end * side, -end * reach], [end * side, end * reach], "x-face");
        out += arrow([-end * reach, end * side], [end * reach, end * side], "y-face");
      }
    }
    return out;
  }

  /* ---------- Rotated stress element ---------- */

  /* d: theta, sn, snPerp, tn, largest (scales the arrows), angle1, angle2, colour */
  function element(W, H, d) {
    const [cx, cy] = [W / 2, H / 2];
    const r = Math.min(W / 2 - 30, H / 2 - 32);
    const half = r * (W < NARROW ? 0.21 : 0.26);
    const show = (value) => short(value, W < NARROW ? 4 : 5);
    const halfText = 4.2 * Math.max(show(d.sn).length, show(d.snPerp).length) + 1;
    // The longest arrow still leaves room for its label before the balloons on the ring.
    const longest = Math.min(r * 0.25, Math.max(16, r - half - 43 - 2 * halfText));
    const length = (stress) =>
      Math.abs(stress) < 5e-4 * d.largest || d.largest === 0 ? 0 : 13 + (longest - 13) * Math.min(1, Math.abs(stress) / d.largest);

    let out = ring(cx, cy, r);
    for (const a of [45, 135, 180, -135, -90, -45]) {
      if (a !== 180 || W / 2 - r > 52) out += ringLabel(cx, cy, r, a, `${num(a, 0)}°`, "tick", 17);
    }
    out += ringLabel(cx, cy, r, 0, svgSymbol("x"), "strong", 6);
    out += ringLabel(cx, cy, r, 90, svgSymbol("y"), "strong", 6);

    // Principal directions: a pair of marks across the ring for each axis. The stress labels
    // fill the quarter from x' to y', so the mark on the far side of the ring gets the name.
    if (d.angle1 !== null) {
      for (const [a, name] of [[d.angle1, "σ_1"], [d.angle2, "σ_2"]]) {
        for (const end of [a, a + 180]) out += line(polar(cx, cy, r + 6, end), polar(cx, cy, r - 20, end), "principal-mark");
        const farSide = Math.cos(rad(a - d.theta - 45)) > 0 ? a + 180 : a;
        const [x, y] = polar(cx, cy, r - 32, farSide);
        out += text([x, y + 5], svgSymbol(name), "halo quiet");
      }
    }

    // Turn from x to the plane's outward normal x'.
    out += arc(cx, cy, r, 0, d.theta, "turn");

    out +=
      `<g transform="translate(${f(cx)} ${f(cy)}) rotate(${-d.theta}) scale(1 -1)">` +
      `<rect class="body" x="${f(-half)}" y="${f(-half)}" width="${f(2 * half)}" height="${f(2 * half)}" fill="${d.colour}"/>` +
      cased((cls) => line([half, -half], [half, half], cls), "plane-edge") +
      faceArrows({ half, sn: d.sn, snPerp: d.snPerp, tn: d.tn, length }) +
      "</g>";

    // Two-line labels stay upright while their positions turn with the element.
    const label = (angle, from, symbol, value) => {
      const reach = from + halfText * Math.abs(Math.cos(rad(angle))) + 17 * Math.abs(Math.sin(rad(angle)));
      const [x, y] = polar(cx, cy, reach, angle);
      return text([x, y - 3], svgSymbol(symbol), "halo") + text([x, y + 15], show(value), "halo strong");
    };
    out += label(d.theta, half + 20 + length(d.sn), "σ_{x′}", d.sn);
    out += label(d.theta + 90, half + 20 + length(d.snPerp), "σ_{y′}", d.snPerp);
    out += label(d.theta + 45, (half + 10) * Math.SQRT2, "τ_{x′y′}", d.tn);
    out += text([W - 4, 18], svgSymbol("θ", `= ${num(d.theta)}°`), "", "end");
    if (r > 150 && Math.abs(rad(d.theta)) * r > 34) {
      const [x, y] = polar(cx, cy, r - 17, d.theta / 2);
      out += text([x, y + 5], svgSymbol("θ"), "halo");
    }

    const handle = polar(cx, cy, r, d.theta);
    out += balloon(polar(cx, cy, r, d.theta + 90), svgSymbol("y′"), "outline", 13);
    out += balloon(handle, svgSymbol("x′"), "plane", 15);
    return { markup: out, cx, cy, r, handle };
  }

  /* ---------- Strain rosette ---------- */

  /*
   * d.gauges             { letter, angle, strain }
   * d.angle1, d.angle2   principal directions, with their strains d.e1 and d.e2
   * d.ex, d.ey, d.gxy    strain state, which turns a circle on the surface into an ellipse
   * d.magnify            how much the deformation is enlarged for the drawing
   */
  function rosette(W, H, d) {
    const [cx, cy] = [W / 2, H / 2];
    const r = Math.min(W / 2 - 52, H / 2 - 32);
    let out = ring(cx, cy, r);
    if (!d.gauges.some((g) => Math.abs(g.angle - 90) < 12)) out += ringLabel(cx, cy, r, 90, svgSymbol("y"), "strong", 6);

    // A circle drawn on the unloaded surface (dashed), and its shape under load. A point at
    // (X, Y) moves by (ex X + gxy/2 Y, gxy/2 X + ey Y).
    const start = r * 0.7;
    const outline = Array.from({ length: 121 }, (_, i) => {
      const [X, Y] = [start * Math.cos(rad(3 * i)), start * Math.sin(rad(3 * i))];
      const x = X + d.magnify * (d.ex * X + (d.gxy / 2) * Y);
      const y = Y + d.magnify * ((d.gxy / 2) * X + d.ey * Y);
      return `${f(cx + x)} ${f(cy - y)}`;
    });
    out += `<path class="ellipse" d="M${outline.join("L")}Z" style="fill: ${d.colour}"/>`;
    out += cased((cls) => disc([cx, cy], start, cls), "unloaded");

    // Principal axes. Heads point outward for extension and inward for contraction.
    if (d.angle1 !== null) {
      for (const [a, strain, name] of [[d.angle1, d.e1, "ε_1"], [d.angle2, d.e2, "ε_2"]]) {
        out += cased((cls) => line(polar(cx, cy, r, a), polar(cx, cy, r, a + 180), cls), "chain");
        for (const end of [a, a + 180]) {
          const [inner, outer] = [polar(cx, cy, r * 0.87, end), polar(cx, cy, r * 0.96, end)];
          out += strain >= 0 ? head(inner, outer, "principal", 12) : head(outer, inner, "principal", 12);
        }
        const free = a > 0 ? a + 180 : a === 0 ? 180 : a; // the gauges fill the upper half
        out += ringLabel(cx, cy, r, free, svgSymbol(name), "strong", 10);
      }
    } else if (d.settled) {
      out += text([cx, cy + r * 0.35], "The strain is equal", "halo") + text([cx, cy + r * 0.35 + 18], "in every direction.", "halo");
    }

    // Foil gauges: grid lines run along the direction being measured, and each gauge
    // stretches or shortens with the surface under it.
    const [inner, width] = [r * 0.22, r * 0.08];
    const axis = { 0: `${svgSymbol("x")} (0°)`, 90: `${svgSymbol("y")} (90°)` };
    for (const g of d.gauges) {
      const end = inner + r * 0.42 * (1 + d.magnify * g.strain);
      let grid = "";
      for (let i = 0; i < 5; i++) {
        const y = (i - 2) * width * 0.36;
        const [from, to] = i % 2 ? [end - 7, inner + 16] : [inner + 16, end - 7];
        grid += `${i ? "L" : "M"}${f(from)} ${f(y)}L${f(to)} ${f(y)}`;
      }
      out +=
        `<g transform="translate(${f(cx)} ${f(cy)}) rotate(${-g.angle})">` +
        `<rect class="backing" x="${f(inner)}" y="${f(-width)}" width="${f(end - inner)}" height="${f(2 * width)}" rx="3"/>` +
        `<path class="foil" d="${grid}"/>` +
        `<rect class="solder" x="${f(inner + 4)}" y="${f(-width * 0.72 - 2.5)}" width="9" height="5"/>` +
        `<rect class="solder" x="${f(inner + 4)}" y="${f(width * 0.72 - 2.5)}" width="9" height="5"/></g>`;
      const degrees = Math.round(g.angle);
      out += ringLabel(cx, cy, r, g.angle, axis[degrees] || `${degrees}°`, "", 17);
      out += balloon(polar(cx, cy, r, g.angle), g.letter, "gauge", 13);
    }
    return { markup: out };
  }

  /* ---------- Sign conventions ---------- */

  /* Left: stresses drawn in their positive sense. Right: how the plane angle is measured. */
  function convention(W, H) {
    const half = 30;
    const [ax, ay] = [W * 0.27, H / 2 + 4];
    const [bx, by] = [W * 0.66, H / 2 + 34];
    const length = () => 24;
    let out =
      `<g transform="translate(${f(ax)} ${f(ay)}) scale(1 -1)">` +
      `<rect class="body" x="${-half}" y="${-half}" width="${2 * half}" height="${2 * half}"/>` +
      faceArrows({ half, sn: 1, snPerp: 1, tn: 1, length }) +
      "</g>";
    out += text([ax + half + 54, ay + 5], svgSymbol("σ_x")) + text([ax, ay - half - 45], svgSymbol("σ_y"));
    out += text([ax + half + 20, ay - half - 8], svgSymbol("τ_xy"));

    const theta = 32;
    const normal = polar(bx, by, 92, theta);
    out += arrow([bx, by], [bx + 104, by], "y-face") + text([bx + 114, by + 5], svgSymbol("x"));
    out += line(polar(bx, by, 54, theta + 90), polar(bx, by, 34, theta - 90), "plane-edge");
    out += arrow([bx, by], normal, "x-face") + text([normal[0] + 12, normal[1] - 2], svgSymbol("x′"));
    out += arc(bx, by, 50, 0, theta, "angle", true) + text([bx + 62, by - 13], svgSymbol("θ"));
    return { markup: out };
  }

  return { mohr, element, rosette, convention };
})();
