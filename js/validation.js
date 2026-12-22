/*
 * validation.js: hand-worked cases and their comparison with the application.
 *
 * The `hand` numbers are typed in as constants, rounded to two decimal places. They come
 * from the working listed with each case, which takes a different route from mechanics.js:
 *
 *   quantity              mechanics.js                    hand working
 *   principal stresses    centre and radius of circle     roots of the characteristic equation
 *   principal direction   half of atan2                   slope from equilibrium of the plane
 *   stresses on a plane   double-angle formulas           resolving the traction (Cauchy)
 *   rosette principals    through ex, ey and gxy          direct formulas in ea, eb and ec
 *
 * The text uses the notation listed in format.js: "σ_x" is a symbol with a subscript, and
 * "{a}/{b}" is a fraction with a above b.
 */
const Validation = ((M) => {
  /* A value rounded to two decimals can be up to 0.005 away from the exact one. */
  const TOLERANCE = 0.005 + 1e-9;

  /* Symbol, name and unit of every compared quantity. */
  const QUANTITIES = {
    s1: ["σ_1", "Major principal stress", "MPa"],
    s2: ["σ_2", "Minor principal stress", "MPa"],
    thetaP1: ["θ_p1", "Direction of the major principal axis", "°"],
    thetaP2: ["θ_p2", "Direction of the minor principal axis", "°"],
    tauMax: ["τ_max", "Maximum in-plane shear stress", "MPa"],
    sn: ["σ_{x′}", "Normal stress on the selected plane", "MPa"],
    tn: ["τ_{x′y′}", "Shear stress on the selected plane", "MPa"],
    ex: ["ε_x", "Normal strain along x", "µε"],
    ey: ["ε_y", "Normal strain along y", "µε"],
    gxy: ["γ_xy", "Engineering shear strain", "µε"],
    e1: ["ε_1", "Major principal strain", "µε"],
    e2: ["ε_2", "Minor principal strain", "µε"],
  };

  const CASES = [
    {
      id: "S1",
      kind: "stress",
      title: "Tension, compression and positive shear",
      purpose: "A general state with all three components present.",
      input: { sx: 90, sy: -30, txy: 45, theta: 30 },
      hand: { s1: 105.0, s2: -45.0, thetaP1: 18.43, thetaP2: -71.57, tauMax: 75.0, sn: 98.97, tn: -29.46 },
      working: [
        "Principal stresses are the roots of σ² − (σ_x + σ_y)σ + (σ_xσ_y − τ_xy²) = 0. Here σ² − 60σ − 4725 = (σ − 105)(σ + 45) = 0, so σ_1 = 105.00 MPa and σ_2 = −45.00 MPa.",
        "On a principal plane the shear is zero, which gives tan θ_p1 = {σ_1 − σ_x}/{τ_xy} = {105 − 90}/{45} = 0.3333. So θ_p1 = 18.43°, and θ_p2 = 18.43° − 90° = −71.57°.",
        "τ_max = {σ_1 − σ_2}/{2} = {105 + 45}/{2} = 75.00 MPa.",
        "The selected plane has normal *n* = (cos 30°, sin 30°) = (0.866025, 0.500000). The traction on it is *t*_x = 90(0.866025) + 45(0.500000) = 100.442 MPa and *t*_y = 45(0.866025) − 30(0.500000) = 23.971 MPa.",
        "Resolving along and across the normal: σ_{x′} = 100.442(0.866025) + 23.971(0.500000) = 98.97 MPa and τ_{x′y′} = −100.442(0.500000) + 23.971(0.866025) = −29.46 MPa.",
      ],
    },
    {
      id: "S2",
      kind: "stress",
      title: "Compression along x with negative shear",
      purpose:
        "Here σ_x is below σ_y, so the common formula θ = {1}/{2} arctan({2τ_xy}/{σ_x − σ_y}) gives 14.04°, which is the direction of σ_2. The case checks that the application reports the direction of σ_1.",
      input: { sx: -100, sy: 50, txy: -40, theta: 110 },
      hand: { s1: 60.0, s2: -110.0, thetaP1: -75.96, thetaP2: 14.04, tauMax: 85.0, sn: 58.16, tn: -17.57 },
      working: [
        "σ² + 50σ − 6600 = (σ − 60)(σ + 110) = 0, so σ_1 = 60.00 MPa and σ_2 = −110.00 MPa.",
        "tan θ_p1 = {σ_1 − σ_x}/{τ_xy} = {60 + 100}/{−40} = −4. So θ_p1 = −75.96°, and θ_p2 = −75.96° + 90° = 14.04°.",
        "τ_max = {60 + 110}/{2} = 85.00 MPa.",
        "*n* = (cos 110°, sin 110°) = (−0.342020, 0.939693). The traction is *t*_x = −100(−0.342020) − 40(0.939693) = −3.386 MPa and *t*_y = −40(−0.342020) + 50(0.939693) = 60.665 MPa.",
        "σ_{x′} = −3.386(−0.342020) + 60.665(0.939693) = 58.16 MPa and τ_{x′y′} = 3.386(0.939693) + 60.665(−0.342020) = −17.57 MPa.",
      ],
    },
    {
      id: "S3",
      kind: "stress",
      title: "Pure shear",
      purpose: "With σ_x = σ_y the fraction {2τ_xy}/{σ_x − σ_y} divides by zero. The case checks that the application still finds the 45° directions.",
      input: { sx: 0, sy: 0, txy: 40, theta: 15 },
      hand: { s1: 40.0, s2: -40.0, thetaP1: 45.0, thetaP2: -45.0, tauMax: 40.0, sn: 20.0, tn: 34.64 },
      working: [
        "σ² − 1600 = 0, so σ_1 = 40.00 MPa and σ_2 = −40.00 MPa.",
        "tan θ_p1 = {40 − 0}/{40} = 1. So θ_p1 = 45.00° and θ_p2 = −45.00°.",
        "τ_max = {40 + 40}/{2} = 40.00 MPa.",
        "*n* = (cos 15°, sin 15°) = (0.965926, 0.258819). The traction is *t*_x = 40(0.258819) = 10.353 MPa and *t*_y = 40(0.965926) = 38.637 MPa.",
        "σ_{x′} = 10.353(0.965926) + 38.637(0.258819) = 20.00 MPa and τ_{x′y′} = −10.353(0.258819) + 38.637(0.965926) = 34.64 MPa.",
      ],
    },
    {
      id: "R1",
      kind: "rosette",
      title: "Rectangular rosette on steel",
      purpose: "Gauges at 0°, 45° and 90°, with a tensile and a compressive principal strain.",
      input: { type: "rectangular", ea: 520, eb: 310, ec: -200, E: 200, nu: 0.3 },
      hand: { ex: 520.0, ey: -200.0, gxy: 300.0, e1: 550.0, e2: -230.0, thetaP1: 11.31, s1: 105.71, s2: -14.29 },
      working: [
        "Write the strain transformation equation for each gauge. At 0°, ε_x = 520.00 µε. At 90°, ε_y = −200.00 µε. At 45°, 310 = {520}/{2} − {200}/{2} + {γ_xy}/{2}, so γ_xy = 300.00 µε.",
        "The direct rosette formula needs only the readings: ε_{1,2} = {ε_a + ε_c}/{2} ± {√{(ε_a − ε_b)² + (ε_b − ε_c)²}}/{√{2}} = 160 ± {√{210² + 510²}}/{√{2}} = 160 ± 390. So ε_1 = 550.00 µε and ε_2 = −230.00 µε.",
        "tan θ_p1 = {ε_1 − ε_x}/{{γ_xy}/{2}} = {30}/{150} = 0.2, so θ_p1 = 11.31°.",
        "The direct stress formula is σ_{1,2} = {*E*}/{2} ({ε_a + ε_c}/{1 − ν} ± {√{2}}/{1 + ν} √{(ε_a − ε_b)² + (ε_b − ε_c)²}) = 100 000 × ({320}/{0.7} ± {780}/{1.3}) × 10^{−6} = 45.714 ± 60.000. So σ_1 = 105.71 MPa and σ_2 = −14.29 MPa.",
        "Hooke’s law in reverse confirms it: ε_1 = {σ_1 − νσ_2}/{*E*} = {105.714 + 0.30 × 14.286}/{200 000} = 550 µε.",
      ],
    },
    {
      id: "R2",
      kind: "rosette",
      title: "Delta rosette on aluminium",
      purpose: "Gauges at 0°, 60° and 120°, with the major principal axis more than 45° from gauge a.",
      input: { type: "delta", ea: -130, eb: 350, ec: 170, E: 70, nu: 0.33 },
      hand: { ex: -130.0, ey: 390.0, gxy: 207.85, e1: 410.0, e2: -150.0, thetaP1: 79.11, s1: 28.32, s2: -1.15 },
      working: [
        "At 0°, ε_x = −130.00 µε. At 60°, 350 = {ε_x}/{4} + {3ε_y}/{4} + {√{3}γ_xy}/{4}. At 120°, 170 = {ε_x}/{4} + {3ε_y}/{4} − {√{3}γ_xy}/{4}. Adding the last two gives 520 = −65 + 1.5ε_y, so ε_y = 390.00 µε. Subtracting them gives 180 = {√{3}γ_xy}/{2}, so γ_xy = 207.85 µε.",
        "The direct rosette formula is ε_{1,2} = {ε_a + ε_b + ε_c}/{3} ± {√{2}}/{3} √{(ε_a − ε_b)² + (ε_b − ε_c)² + (ε_c − ε_a)²} = 130 ± 0.47140 × √{480² + 180² + 300²} = 130 ± 280. So ε_1 = 410.00 µε and ε_2 = −150.00 µε.",
        "tan θ_p1 = {ε_1 − ε_x}/{{γ_xy}/{2}} = {540}/{103.923} = 5.1962, so θ_p1 = 79.11°.",
        "The direct stress formula is σ_{1,2} = {*E*}/{3} ({ε_a + ε_b + ε_c}/{1 − ν} ± {√{2}}/{1 + ν} √{(ε_a − ε_b)² + (ε_b − ε_c)² + (ε_c − ε_a)²}) = 23 333.3 × ({390}/{0.67} ± {840}/{1.33}) × 10^{−6} = 13.5821 ± 14.7368. So σ_1 = 28.32 MPa and σ_2 = −1.15 MPa.",
        "Hooke’s law in reverse confirms it: ε_1 = {σ_1 − νσ_2}/{*E*} = {28.319 + 0.33 × 1.155}/{70 000} = 410 µε.",
      ],
    },
  ];

  /* Runs one case through the application's own functions and sets it beside the hand values. */
  function compare(testCase) {
    const result =
      testCase.kind === "stress" ? M.analyseStress(testCase.input) : M.analyseRosette(testCase.input);
    return Object.entries(testCase.hand).map(([key, hand]) => {
      const app = result[key];
      const difference = app - hand;
      return { key, hand, app, difference, agrees: Math.abs(difference) <= TOLERANCE };
    });
  }

  return { QUANTITIES, CASES, compare };
})(typeof module !== "undefined" ? require("./mechanics.js") : Mechanics);

if (typeof module !== "undefined") module.exports = Validation;
