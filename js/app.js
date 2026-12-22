/*
 * app.js: connects the page to the calculations.
 *
 * Every change follows the same path: read the fields, call mechanics.js, write the results
 * and the working, then move the figures to the new values. The input fields are the only
 * place where the current values are kept, so what is shown is always what is calculated.
 */
(() => {
  const { num, plain, bracket, typeset } = Format;
  const $ = (id) => document.getElementById(id);

  /* ---------- Reading the inputs ---------- */

  const STRESS_FIELDS = ["sx", "sy", "txy", "theta"];
  const ROSETTE_FIELDS = ["ea", "eb", "ec", "E", "nu"];

  /* Physical limits of the elastic constants of an isotropic material. */
  const LIMITS = {
    E: (v) => (v > 0 ? "" : "Young’s modulus must be greater than 0 GPa."),
    nu: (v) => (v > -1 && v <= 0.5 ? "" : "Poisson’s ratio must be above −1 and no more than 0.5."),
  };

  /* Returns the numbers in the given fields, or null after saying what needs fixing. */
  function read(fields, errorId) {
    const values = {};
    let firstProblem = "";
    for (const id of fields) {
      const field = $(id);
      const value = field.valueAsNumber;
      let problem = "";
      if (!Number.isFinite(value)) problem = `Enter a number for ${field.dataset.name}.`;
      else if (LIMITS[id]) problem = LIMITS[id](value);
      field.setAttribute("aria-invalid", problem !== "");
      firstProblem = firstProblem || problem;
      values[id] = value;
    }
    $(errorId).textContent = firstProblem && `${firstProblem} The results shown are for the last valid values.`;
    return firstProblem ? null : values;
  }

  /* ---------- Writing the outputs ---------- */

  const angle = (value) => (value === null ? "any direction" : `at ${num(value)}°`);

  /* One cell of the results block. rows: [symbol, value, unit, note] */
  function cell(title, rows, extra = "") {
    const lines = rows.map(
      ([symbol, value, unit, note = ""]) =>
        `<div><dt>${typeset(symbol)}</dt><dd><b>${num(value)}</b> ${unit} <span>${note}</span></dd></div>`
    );
    return `<section><h3>${title}</h3><dl>${lines.join("")}</dl>${extra}</section>`;
  }

  /* steps: [explanation, equation, equation, ...] */
  function showWorking(id, steps) {
    $(id).innerHTML = steps
      .map(([text, ...equations]) => `<li><p>${typeset(text)}</p>${equations.map((e) => `<span>${typeset(e)}</span>`).join("")}</li>`)
      .join("");
  }

  /* Draws a figure at the size it has on the page. Hidden figures have no size and are skipped.
     The viewBox lets a finished figure shrink to fit a printed page. */
  function draw(id, figure, data) {
    const svg = $(id);
    const { width, height } = svg.getBoundingClientRect();
    if (!width) return null;
    const result = figure(width, height, data);
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.innerHTML = result.markup;
    const grab = svg.parentElement.querySelector(".grab");
    if (grab) {
      grab.hidden = !result.handle;
      if (result.handle) [grab.style.left, grab.style.top] = result.handle.map((v) => `${v}px`);
    }
    return result;
  }

  /* ---------- Motion ---------- */

  /*
   * Each analysis tab has a view: the values its figures are showing at this moment, and the
   * function that draws them. When the inputs change, the values glide to the new ones. Every
   * frame is worked out again from the moving stresses or strains, so the figures obey the
   * equations all the way.
   */
  const stressView = { shown: null, draw: drawStress };
  const rosetteView = { shown: null, draw: drawRosette };
  let current = stressView; // the view that drew last, redrawn when the page changes size

  const still = matchMedia("(prefers-reduced-motion: reduce)");

  function glide(view, target, milliseconds) {
    cancelAnimationFrame(view.request);
    current = view;
    view.target = target;
    const from = { ...view.shown };
    const begin = performance.now();
    const step = (now) => {
      const time = milliseconds && !still.matches ? Math.min(1, Math.max(0, (now - begin) / milliseconds)) : 1;
      const eased = 1 - (1 - time) ** 3; // quick start, gentle stop
      for (const key in target) {
        view.shown[key] = time === 1 ? target[key] : from[key] + (target[key] - from[key]) * eased;
      }
      view.settled = time === 1;
      view.draw(view.shown);
      if (time < 1) view.request = requestAnimationFrame(step);
    };
    step(begin);
  }

  /* The first time a tab is seen, its load is applied from almost nothing. */
  function present(view, target, loads, milliseconds) {
    if (view.shown) return glide(view, target, milliseconds);
    view.shown = { ...target };
    for (const key of loads) view.shown[key] *= 0.02;
    glide(view, target, 1600);
  }

  /* ---------- Fringe colours and the picture in the header ---------- */

  const lightField = () => document.documentElement.dataset.field === "light";

  /* Paints every plate picture on the page: the header, and the portrait if it is there.
     Repaints only when the picture would change, which leaves turning the plane fast. */
  let painted = "";
  function paintPlate({ sx, sy, txy, perStress }) {
    const plate = $("plate");
    const wanted = [sx, sy, txy, perStress, plate.clientWidth, plate.clientHeight, lightField()].join();
    if (wanted === painted) return;
    painted = wanted;
    const principal = Mechanics.principal(sx, sy, txy);
    for (const canvas of document.querySelectorAll(".plate")) {
      Fringes.drawPlate(canvas, { sx, sy, txy }, principal, perStress, lightField());
    }
  }

  /* Moving over the picture replaces its caption with the stress difference at that point. */
  function readPicture(event) {
    const { sx, sy, txy } = current.shown;
    const applied = 2 * Mechanics.principal(sx, sy, txy).radius;
    const difference = Fringes.readPlate($("plate"), current.shown, event.offsetX, event.offsetY);
    $("plate-caption").hidden = true;
    $("plate-reading").hidden = false;
    $("plate-reading").innerHTML =
      difference === null
        ? typeset(`σ_1 − σ_2 far from the hole is ${num(applied, 1)} MPa.`)
        : typeset(`σ_1 − σ_2 at this point is ${num(difference, 1)} MPa.`);
  }
  function leavePicture() {
    $("plate-caption").hidden = false;
    $("plate-reading").hidden = true;
  }

  /* Colour scale beside the picture: four fringes, labelled with the stress difference they stand for. */
  function showScale(perFringe) {
    const stops = Array.from({ length: 65 }, (_, i) => Fringes.css(i / 16, lightField()));
    $("scale-bar").style.background = `linear-gradient(90deg, ${stops.join(", ")})`;
    $("scale-end").textContent = `${plain(4 * perFringe)} MPa`;
  }

  /* Axes are scaled to fit the final circle. A circle of zero radius still needs a scale. */
  const frameRadius = (centre, radius) => radius || Math.abs(centre) / 4 || 1;

  /* ---------- Part 1: plane stress ---------- */

  /* Same direction, written between -180 (excluded) and 180 degrees. */
  const wrap = (a) => a - 360 * Math.ceil((a - 180) / 360);

  let stress = null; // latest result, used by the buttons and by dragging

  function renderStress(milliseconds = 350) {
    const input = read(STRESS_FIELDS, "stress-error");
    if (!input) return;
    const { sx, sy, txy, theta } = input;
    const r = (stress = Mechanics.analyseStress(input));
    const unique = r.thetaP1 !== null;
    $("theta-slider").value = wrap(theta);
    $("to-principal").disabled = $("to-shear").disabled = !unique;

    // With the third principal stress zero, a larger shear acts out of plane when s1 and s2 share a sign.
    const outOfPlane =
      num(r.tauAbs) === num(r.tauMax)
        ? ""
        : `<p>${typeset(`σ_1 and σ_2 have the same sign, so the largest shear of all is out of plane: ${num(r.tauAbs)} MPa.`)}</p>`;
    $("stress-results").innerHTML =
      cell("Principal stresses", [
        ["σ_1", r.s1, "MPa", angle(r.thetaP1)],
        ["σ_2", r.s2, "MPa", angle(r.thetaP2)],
      ]) +
      cell(
        "Maximum in-plane shear",
        [["τ_max", r.tauMax, "MPa"]],
        `<p>${
          unique
            ? typeset(`On the planes at ${num(r.thetaS1)}° (+) and ${num(r.thetaS2)}° (−), where the normal stress is ${num(r.mean)} MPa.`)
            : "There is no in-plane shear at any angle."
        }</p>${outOfPlane}`
      ) +
      cell(typeset(`Selected plane, θ = ${plain(theta)}°`), [
        ["σ_{x′}", r.sn, "MPa", "normal"],
        ["τ_{x′y′}", r.tn, "MPa", "shear"],
      ]) +
      cell("Circle", [
        ["σ_avg", r.mean, "MPa", "centre"],
        ["*R*", r.radius, "MPa", "radius"],
      ]);

    // Turn the shorter way round to the new angle.
    const shownTheta = stressView.shown ? stressView.shown.theta : theta;
    const perFringe = Fringes.stressPerFringe(r);
    const target = {
      sx,
      sy,
      txy,
      theta: theta + 360 * Math.round((shownTheta - theta) / 360),
      centre: r.mean,
      radius: frameRadius(r.mean, r.radius),
      perStress: 1 / perFringe,
    };
    showScale(perFringe);
    present(stressView, target, ["sx", "sy", "txy"], milliseconds);
    remember(input);
    writeStressWorking(input, r);
  }

  function drawStress(shown) {
    const { sx, sy, txy, centre, radius, perStress } = shown;
    const r = Mechanics.analyseStress(shown);
    const theta = wrap(shown.theta);
    const fringes = (r.s1 - r.s2) * perStress; // fringe order of the state itself, at the rim of the circle
    paintPlate(shown);

    const shearDown = !$("shear-up").checked;
    stressView.circle = draw("mohr", Figures.mohr, {
      id: "stress-fringes",
      centre: r.mean,
      radius: r.radius,
      frame: { centre, radius },
      shade: (fraction) => Fringes.css(fraction * fringes, lightField()),
      angle1: r.thetaP1,
      shearDown,
      names: { major: "σ_1", minor: "σ_2", peak: "τ_max" },
      axes: {
        normal: "Normal stress σ (MPa), tension positive",
        shear: `Shear stress τ (MPa), positive ${shearDown ? "downward" : "upward"}`,
      },
      diameters: [
        { from: [sx, txy], to: [sy, -txy], cls: "given" },
        { from: [r.sn, r.tn], to: [r.snPerp, -r.tn], cls: "plane" },
      ],
      marks: [
        { letter: "X", at: [sx, txy], cls: "given" },
        { letter: "Y", at: [sy, -txy], cls: "given" },
        { letter: "Q", at: [r.snPerp, -r.tn], cls: "outline" },
        { letter: "P", at: [r.sn, r.tn], cls: "plane" },
      ],
      selected: { at: [r.sn, r.tn], theta },
    });
    stressView.ring = draw("element", Figures.element, {
      theta,
      sn: r.sn,
      snPerp: r.snPerp,
      tn: r.tn,
      largest: Math.max(Math.abs(centre + radius), Math.abs(centre - radius)),
      angle1: r.thetaP1,
      angle2: r.thetaP2,
      colour: Fringes.css(fringes, lightField()),
    });
    draw("convention", Figures.convention);
  }

  function writeStressWorking({ sx, sy, txy, theta }, r) {
    const unique = r.thetaP1 !== null;
    const half = (sx - sy) / 2;
    showWorking("stress-working", [
      ["Centre of the circle", `σ_avg = {σ_x + σ_y}/{2} = {${plain(sx)} + ${bracket(sy)}}/{2} = ${num(r.mean)} MPa`],
      [
        "Radius of the circle",
        `*R* = √{({σ_x − σ_y}/{2})² + τ_xy²} = √{${bracket(half)}² + ${bracket(txy)}²} = ${num(r.radius)} MPa`,
      ],
      [
        "Principal stresses",
        `σ_1 = σ_avg + *R* = ${num(r.mean)} + ${num(r.radius)} = ${num(r.s1)} MPa`,
        `σ_2 = σ_avg − *R* = ${num(r.mean)} − ${num(r.radius)} = ${num(r.s2)} MPa`,
      ],
      unique
        ? [
            "Principal directions, using the two-argument arctangent so that θ_p1 belongs to σ_1",
            `θ_p1 = {1}/{2} atan2(τ_xy, {σ_x − σ_y}/{2}) = {1}/{2} atan2(${plain(txy)}, ${plain(half)}) = ${num(r.thetaP1)}°`,
            `θ_p2 = θ_p1 ± 90° = ${num(r.thetaP2)}°`,
          ]
        : ["Principal directions", "*R* = 0, so every direction is principal"],
      unique
        ? [
            "Maximum in-plane shear stress, on planes 45° from the principal planes",
            `τ_max = *R* = {σ_1 − σ_2}/{2} = {${num(r.s1)} − ${bracket(r.s2, num)}}/{2} = ${num(r.tauMax)} MPa at θ_p1 ∓ 45° = ${num(r.thetaS1)}° and ${num(r.thetaS2)}°`,
          ]
        : ["Maximum in-plane shear stress", "τ_max = *R* = 0"],
      [
        `Stresses on the plane at θ = ${plain(theta)}°, so 2θ = ${plain(2 * theta)}°`,
        `σ_{x′} = σ_avg + {σ_x − σ_y}/{2} cos 2θ + τ_xy sin 2θ = ${num(r.mean)} + ${bracket(half)} cos ${bracket(2 * theta)}° + ${bracket(txy)} sin ${bracket(2 * theta)}° = ${num(r.sn)} MPa`,
        `τ_{x′y′} = −{σ_x − σ_y}/{2} sin 2θ + τ_xy cos 2θ = −${bracket(half)} sin ${bracket(2 * theta)}° + ${bracket(txy)} cos ${bracket(2 * theta)}° = ${num(r.tn)} MPa`,
      ],
    ]);
  }

  /* Four decimals keep the leftover shear on a principal plane well below 0.01 MPa. */
  function setTheta(value, milliseconds = 0) {
    $("theta").value = Number(value.toFixed(4));
    renderStress(milliseconds);
  }

  /* Turns the plane steadily, 30 degrees each second, until it is stopped. */
  let spinning = 0;
  function spin(on) {
    cancelAnimationFrame(spinning);
    $("spin").setAttribute("aria-pressed", on);
    $("spin").textContent = on ? "Stop" : "Spin";
    if (!on) return;
    let theta = $("theta").valueAsNumber || 0;
    let last = performance.now();
    const turn = (now) => {
      theta = wrap(theta + Math.max(0, now - last) * 0.03);
      last = now;
      setTheta(Number(theta.toFixed(1)));
      spinning = requestAnimationFrame(turn);
    };
    spinning = requestAnimationFrame(turn);
  }

  /* Dragging gives whole degrees, except within one degree of a principal or maximum shear
     plane, where the exact angle is used so that the shear really does vanish or peak. */
  function snap(theta) {
    const special = [stress.thetaP1, stress.thetaP2, stress.thetaS1, stress.thetaS2];
    const offsets = special.filter((a) => a !== null).map((a) => Mechanics.foldAngle(theta - a));
    const near = offsets.find((offset) => Math.abs(offset) < 1);
    return near === undefined ? Math.round(theta) : wrap(theta - near);
  }

  /*
   * A pointer on Mohr's circle fixes 2θ, and therefore θ only to within 180 degrees.
   * The choice nearest the present angle is kept, so two turns of the circle carry the
   * element through one full turn without a jump.
   */
  function thetaFromCircle(x, y) {
    const { cx, cy, down } = stressView.circle;
    const onScreen = (Math.atan2(cy - y, x - cx) * 180) / Math.PI;
    const candidate = stress.thetaP1 + (down * onScreen) / 2;
    const present = $("theta").valueAsNumber || 0;
    return wrap(candidate + 180 * Math.round((present - candidate) / 180));
  }

  function thetaFromRing(x, y) {
    const { cx, cy } = stressView.ring;
    return (Math.atan2(cy - y, x - cx) * 180) / Math.PI;
  }

  /* Drag the handle, or click anywhere away from the centre, to choose a plane. */
  function makeDraggable(svg, viewOf, toTheta) {
    const stage = svg.parentElement;
    const grab = stage.querySelector(".grab");
    const move = (event) => {
      const view = viewOf();
      if (!view || !view.handle) return;
      const area = svg.getBoundingClientRect();
      const [x, y] = [event.clientX - area.left, event.clientY - area.top];
      if (Math.hypot(x - view.cx, y - view.cy) < 12) return;
      spin(false);
      setTheta(snap(toTheta(x, y)));
    };
    grab.addEventListener("pointerdown", (event) => grab.setPointerCapture(event.pointerId));
    grab.addEventListener("pointermove", (event) => grab.hasPointerCapture(event.pointerId) && move(event));
    stage.addEventListener("click", move);
  }

  /* ---------- Part 2: strain rosette ---------- */

  const rosetteType = () => $("rosette-form").elements.type.value;
  let rosette = null;

  function renderRosette(milliseconds = 350) {
    const type = rosetteType();
    const { angles } = Mechanics.ROSETTES[type];
    ["a", "b", "c"].forEach((letter, i) => ($(`angle-${letter}`).textContent = `${angles[i]}°`));

    const input = read(ROSETTE_FIELDS, "rosette-error");
    if (!input) return;
    const r = (rosette = Mechanics.analyseRosette({ type, ...input }));

    $("rosette-results").innerHTML =
      cell("Strain components", [
        ["ε_x", r.ex, "µε"],
        ["ε_y", r.ey, "µε"],
        ["γ_xy", r.gxy, "µε", "engineering shear"],
      ]) +
      cell("Principal strains", [
        ["ε_1", r.e1, "µε", angle(r.thetaP1)],
        ["ε_2", r.e2, "µε", angle(r.thetaP2)],
        ["γ_max", r.gMax, "µε", "in plane"],
      ]) +
      cell("Principal stresses", [
        ["σ_1", r.s1, "MPa", angle(r.thetaP1)],
        ["σ_2", r.s2, "MPa", angle(r.thetaP2)],
        ["τ_max", (r.s1 - r.s2) / 2, "MPa", "in plane"],
      ]) +
      cell(
        "Stress components",
        [
          ["σ_x", r.sx, "MPa"],
          ["σ_y", r.sy, "MPa"],
          ["τ_xy", r.txy, "MPa"],
        ],
        '<button type="button" id="to-stress">Open in Plane stress</button>'
      );

    // The drawing enlarges the deformation so that the greatest strain changes a length by 17 percent.
    const magnify = 0.17 / (Math.max(Math.abs(r.e1), Math.abs(r.e2)) || 1);
    $("magnify").textContent = plain(Number((magnify * 1e6).toPrecision(2)));
    const perFringe = Fringes.stressPerFringe(r);
    const target = {
      ex: r.ex,
      ey: r.ey,
      gxy: r.gxy,
      sx: r.sx,
      sy: r.sy,
      txy: r.txy,
      angleB: angles[1],
      angleC: angles[2],
      centre: r.mean,
      radius: frameRadius(r.mean, r.radius),
      magnify,
      perStress: 1 / perFringe,
    };
    showScale(perFringe);
    present(rosetteView, target, ["ex", "ey", "gxy", "sx", "sy", "txy"], milliseconds);
    remember({ type, ...input });
    writeRosetteWorking({ type, ...input }, r);
  }

  function drawRosette(shown) {
    const { ex, ey, gxy, sx, sy, txy, centre, radius, magnify, perStress } = shown;
    const p = Mechanics.principal(ex, ey, gxy / 2);
    const fringes = 2 * Mechanics.principal(sx, sy, txy).radius * perStress;
    const gauges = [0, shown.angleB, shown.angleC].map((angle, i) => {
      const { xx, xy } = Mechanics.rotate(ex, ey, gxy / 2, angle);
      return { letter: "abc"[i], angle, strain: xx, at: [xx, xy] };
    });
    paintPlate(shown);
    draw("rosette-figure", Figures.rosette, {
      gauges,
      ex,
      ey,
      gxy,
      magnify,
      angle1: p.angle1,
      angle2: p.angle2,
      e1: p.major,
      e2: p.minor,
      settled: rosetteView.settled,
      colour: Fringes.css(fringes, lightField()),
    });
    draw("strain-circle", Figures.mohr, {
      id: "strain-fringes",
      centre: p.centre,
      radius: p.radius,
      frame: { centre, radius },
      shade: (fraction) => Fringes.css(fraction * fringes, lightField()),
      angle1: p.angle1,
      shearDown: true,
      names: { major: "ε_1", minor: "ε_2", peak: "½γ_max" },
      axes: { normal: "Normal strain ε (µε), extension positive", shear: "Half shear strain γ/2 (µε), positive downward" },
      diameters: gauges.map((g) => ({ from: [p.centre, 0], to: g.at, cls: "given" })),
      marks: gauges.map((g) => ({ letter: g.letter, at: g.at, cls: "gauge" })),
      selected: null,
    });
  }

  function writeRosetteWorking({ type, ea, eb, ec, E, nu }, r) {
    const unique = r.thetaP1 !== null;
    const [a, b, c] = [ea, eb, ec].map((strain) => bracket(strain));
    const reduction =
      type === "rectangular"
        ? [
            `ε_x = ε_a = ${num(r.ex)} µε`,
            `ε_y = ε_c = ${num(r.ey)} µε`,
            `γ_xy = 2ε_b − ε_a − ε_c = 2${b.startsWith("(") ? b : `(${b})`} − ${a} − ${c} = ${num(r.gxy)} µε`,
          ]
        : [
            `ε_x = ε_a = ${num(r.ex)} µε`,
            `ε_y = {2ε_b + 2ε_c − ε_a}/{3} = {2(${plain(eb)}) + 2(${plain(ec)}) − ${a}}/{3} = ${num(r.ey)} µε`,
            `γ_xy = {2(ε_b − ε_c)}/{√{3}} = {2(${plain(eb)} − ${c})}/{√{3}} = ${num(r.gxy)} µε`,
          ];
    // Hooke's law for the stress along one axis, from the strains along it and across it.
    const hooke = (along, across, strainAlong, strainAcross, stress) =>
      `σ_${along} = {*E*}/{1 − ν²} (ε_${along} + νε_${across}) = {${plain(E)}}/{1 − ${bracket(nu)}²} [${num(strainAlong)} + ${bracket(nu)}(${num(strainAcross)})] × 10^{−3} = ${num(stress)} MPa`;
    showWorking("rosette-working", [
      [`Strain components from the ${Mechanics.ROSETTES[type].name.toLowerCase()} rosette equations`, ...reduction],
      [
        "Centre and radius of the strain circle",
        `ε_avg = {ε_x + ε_y}/{2} = {${num(r.ex)} + ${bracket(r.ey, num)}}/{2} = ${num(r.mean)} µε`,
        `*R* = √{({ε_x − ε_y}/{2})² + ({γ_xy}/{2})²} = √{${bracket((r.ex - r.ey) / 2)}² + ${bracket(r.gxy / 2)}²} = ${num(r.radius)} µε`,
      ],
      [
        "Principal strains and maximum in-plane shear strain",
        `ε_1 = ε_avg + *R* = ${num(r.mean)} + ${num(r.radius)} = ${num(r.e1)} µε`,
        `ε_2 = ε_avg − *R* = ${num(r.mean)} − ${num(r.radius)} = ${num(r.e2)} µε`,
        `γ_max = 2*R* = 2(${num(r.radius)}) = ${num(r.gMax)} µε`,
      ],
      unique
        ? [
            "Principal directions, measured from gauge a",
            `θ_p1 = {1}/{2} atan2(γ_xy, ε_x − ε_y) = {1}/{2} atan2(${num(r.gxy)}, ${num(r.ex - r.ey)}) = ${num(r.thetaP1)}°`,
            `θ_p2 = θ_p1 ± 90° = ${num(r.thetaP2)}°`,
          ]
        : ["Principal directions", "*R* = 0, so every direction is principal"],
      [
        "Principal stresses from Hooke’s law for plane stress (GPa × µε × 10^{−3} = MPa)",
        hooke("1", "2", r.e1, r.e2, r.s1),
        hooke("2", "1", r.e2, r.e1, r.s2),
      ],
      [
        "Maximum in-plane shear stress",
        `τ_max = {σ_1 − σ_2}/{2} = {${num(r.s1)} − ${bracket(r.s2, num)}}/{2} = ${num((r.s1 - r.s2) / 2)} MPa`,
      ],
      [
        "Stress components from the same law and the shear modulus *G*",
        hooke("x", "y", r.ex, r.ey, r.sx),
        hooke("y", "x", r.ey, r.ex, r.sy),
        `τ_xy = *G*γ_xy = {*E*}/{2(1 + ν)} γ_xy = {${plain(E)}}/{2(1 + ${bracket(nu)})} (${num(r.gxy)}) × 10^{−3} = ${num(r.txy)} MPa`,
      ],
      [
        "Check: putting ε_x, ε_y and γ_xy back into ε(φ) = ε_x cos² φ + ε_y sin² φ + γ_xy sin φ cos φ returns the readings",
        Mechanics.ROSETTES[type].angles
          .map((phi) => `ε(${phi}°) = ${num(Mechanics.gaugeStrain(r.ex, r.ey, r.gxy, phi))}`)
          .join(", ") + " µε",
      ],
    ]);
  }

  /* ---------- Part 3: validation ---------- */

  const INPUT_LABELS = {
    sx: ["σ_x", " MPa"], sy: ["σ_y", " MPa"], txy: ["τ_xy", " MPa"], theta: ["θ", "°"],
    ea: ["ε_a", " µε"], eb: ["ε_b", " µε"], ec: ["ε_c", " µε"], E: ["*E*", " GPa"], nu: ["ν", ""],
  };

  function renderValidation() {
    let total = 0;
    let agreeing = 0;
    const report = (c) => {
      const rows = Validation.compare(c);
      total += rows.length;
      agreeing += rows.filter((row) => row.agrees).length;
      const inputs = Object.keys(c.input)
        .filter((key) => INPUT_LABELS[key])
        .map((key) => `${INPUT_LABELS[key][0]} = ${plain(c.input[key])}${INPUT_LABELS[key][1]}`)
        .join(", ");
      const body = rows.map(({ key, hand, app, difference, agrees }) => {
        const [symbol, name, unit] = Validation.QUANTITIES[key];
        return `<tr><th scope="row" title="${name}">${typeset(symbol)} <small>(${unit})</small></th><td>${num(hand)}</td><td>${num(app, 4)}</td><td>${num(difference, 4)}</td><td>${agrees ? "✓ <span>Agrees</span>" : "✗ <span>Differs</span>"}</td></tr>`;
      });
      return `<article class="case">
        <h3>${c.id}. ${c.title}</h3>
        <p>${typeset(c.purpose)}</p>
        <table>
          <caption>${typeset(`Inputs: ${inputs}`)}</caption>
          <thead><tr><th scope="col">Quantity</th><th scope="col">Hand</th><th scope="col">Application</th><th scope="col">Difference</th><th scope="col">Result</th></tr></thead>
          <tbody>${body.join("")}</tbody>
        </table>
        <details open><summary>Hand working</summary><ol>${c.working.map((step) => `<li>${typeset(step)}</li>`).join("")}</ol></details>
        <button type="button" data-case="${c.id}">Open ${c.id} in ${c.kind === "stress" ? "Plane stress" : "Strain rosette"}</button>
      </article>`;
    };
    const column = (title, kind) =>
      `<section><h2>${title}</h2>${Validation.CASES.filter((c) => c.kind === kind).map(report).join("")}</section>`;
    $("cases").innerHTML = column("Two-dimensional stress", "stress") + column("Strain rosettes", "rosette");
    $("validation-summary").textContent =
      `${agreeing} of ${total} values agree with the hand calculations to two decimal places, across ${Validation.CASES.length} cases.`;
  }

  /* Puts a set of values into the fields that hold them. */
  function fill(values) {
    for (const [key, value] of Object.entries(values)) {
      if (key === "type") $("rosette-form").elements.type.value = value;
      else $(key).value = Number(value.toFixed(4));
    }
  }

  /* ---------- Tabs, saved inputs and events ---------- */

  const TABS = ["stress", "rosette", "validation"];

  /* An address ending in the number of a validation case, such as #S1, opens that case. It is
     replaced by the name of the tab, so that the Back button does not load the case again. */
  function showTab() {
    let wanted = location.hash.slice(1);
    const linked = Validation.CASES.find((c) => c.id === wanted);
    if (linked) {
      fill(linked.input);
      wanted = linked.kind;
      history.replaceState(null, "", `#${wanted}`);
    }
    const chosen = TABS.includes(wanted) ? wanted : "stress";
    for (const tab of TABS) $(`view-${tab}`).hidden = tab !== chosen;
    for (const link of document.querySelectorAll("nav a")) {
      if (link.hash === `#${chosen}`) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
    if (chosen !== "stress") spin(false);
    if (chosen === "rosette") renderRosette();
    else if (chosen === "stress" || !current.shown) renderStress(); // the header needs a state on every tab
  }

  /* Switches between the dark field and the light field, and remembers the choice. */
  function setField(light) {
    document.documentElement.dataset.field = light ? "light" : "dark";
    $("field").textContent = light ? "Dark field" : "Light field";
    remember({ light });
    if (!current.shown) return;
    showScale(1 / current.shown.perStress);
    current.draw(current.shown);
  }

  /* Paper is white, so the page changes to the light field while it is printed. The mark on the
     root element sets the sizes at which the pictures are drawn for paper, in style.css. */
  const page = document.documentElement;
  let lightBefore = false;
  addEventListener("beforeprint", () => {
    if (!("paper" in page.dataset)) lightBefore = lightField();
    page.dataset.paper = "";
    spin(false);
    setField(true);
    glide(current, current.target, 0); // finish any movement
  });
  addEventListener("afterprint", () => {
    delete page.dataset.paper;
    setField(lightBefore);
  });

  /* The last valid inputs are remembered on this device only. Browsers can block storage,
     in which case the page simply starts from the examples. */
  const STORE = "stress-rosette-inputs";
  const remembered = {};
  function remember(values) {
    Object.assign(remembered, values);
    try { localStorage.setItem(STORE, JSON.stringify(remembered)); } catch { /* storage blocked */ }
  }
  function restore() {
    let light = false;
    try {
      const { light: saved, ...inputs } = JSON.parse(localStorage.getItem(STORE)) || {};
      fill(inputs);
      Object.assign(remembered, inputs);
      light = Boolean(saved);
    } catch { /* storage blocked or unreadable: keep the examples */ }
    setField(light);
  }

  function onForm(id, render) {
    $(id).addEventListener("submit", (event) => event.preventDefault());
    $(id).addEventListener("input", () => { spin(false); render(); });
    $(id).addEventListener("reset", () => { spin(false); setTimeout(render, 0, 700); }); // fields change after this event
  }

  $("theta-slider").addEventListener("input", (event) => {
    event.stopPropagation(); // the slider writes to the number field, which is what gets read
    spin(false);
    setTheta(event.target.valueAsNumber);
  });
  const turnTo = (id, theta) => $(id).addEventListener("click", () => { spin(false); setTheta(theta(), 800); });
  turnTo("to-principal", () => stress.thetaP1);
  turnTo("to-shear", () => stress.thetaS1);
  turnTo("to-x", () => 0);
  $("spin").addEventListener("click", () => spin($("spin").getAttribute("aria-pressed") !== "true"));
  $("shear-up").addEventListener("change", () => stressView.draw(stressView.shown));
  $("field").addEventListener("click", () => setField(!lightField()));
  for (const button of document.querySelectorAll(".print")) button.addEventListener("click", () => print());
  for (const type of ["pointerdown", "pointermove"]) $("plate").addEventListener(type, readPicture);
  $("plate").addEventListener("pointerleave", leavePicture);
  makeDraggable($("mohr"), () => stressView.circle, thetaFromCircle);
  makeDraggable($("element"), () => stressView.ring, thetaFromRing);

  $("rosette-form").addEventListener("click", (event) => {
    const material = event.target.closest("[data-modulus]");
    if (!material) return;
    $("E").value = material.dataset.modulus;
    $("nu").value = material.dataset.poisson;
    renderRosette();
  });
  $("rosette-results").addEventListener("click", (event) => {
    if (event.target.id !== "to-stress") return;
    fill({ sx: rosette.sx, sy: rosette.sy, txy: rosette.txy });
    location.hash = "stress";
  });
  $("cases").addEventListener("click", (event) => {
    const chosen = Validation.CASES.find((c) => c.id === event.target.dataset.case);
    if (!chosen) return;
    fill(chosen.input);
    location.hash = chosen.kind;
  });

  restore();
  onForm("stress-form", renderStress);
  onForm("rosette-form", renderRosette);
  renderValidation();
  addEventListener("hashchange", () => { showTab(); scrollTo(0, 0); });
  showTab();
  const redraw = new ResizeObserver(() => current.shown && current.draw(current.shown));
  for (const id of ["plate", "mohr", "rosette-figure"]) redraw.observe($(id));
})();
