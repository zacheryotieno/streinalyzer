# Streinalyzer

An interactive web application for two-dimensional stress analysis and strain rosette reduction, written for EMT 5203 Experimental Stress Analysis.

**Live application:** https://zacheryotieno.github.io/streinalyzer/

![The plane stress tab, with Mohr's circle beside the rotated stress element](docs/plane-stress.png)

- **Plane stress** takes σ<sub>x</sub>, σ<sub>y</sub>, τ<sub>xy</sub> and any plane angle θ. It gives the principal stresses and their directions, the maximum in-plane shear stress, and the normal and shear stresses on the selected plane. Mohr's circle and the stress element turn together: drag point P round the circle, drag x′ round the ring, press **Spin**, or type an angle.
- **Strain rosette** takes three gauge readings from a rectangular (0°, 45°, 90°) or delta (0°, 60°, 120°) rosette with Young's modulus and Poisson's ratio. It gives ε<sub>x</sub>, ε<sub>y</sub> and γ<sub>xy</sub>, the principal strains and directions, and the principal stresses.
- **Validation** compares the application with five hand-worked cases while the page is open.

Both analysis tabs also show the working with the current numbers substituted. The coloured bands are photoelastic fringes, calculated from the current stresses. They are explained in [Colours and the header picture](#colours-and-the-header-picture). The **Light field** button swaps the black page for a white one, for projectors. **Print or save as PDF** puts the inputs, figures, results and working of the open tab on white paper.

## Contents

1. [Running the application](#running-the-application)
2. [Sign conventions and units](#sign-conventions-and-units)
3. [Equations: plane stress](#equations-plane-stress)
4. [Equations: strain rosettes](#equations-strain-rosettes)
5. [Colours and the header picture](#colours-and-the-header-picture)
6. [Assumptions and limits](#assumptions-and-limits)
7. [Validation](#validation)
8. [Code structure](#code-structure)

## Running the application

Open `index.html` in a browser. There is nothing to install or build, and the page makes no network requests beyond its own files.

To run the automated tests, install Node.js 18 or later and run this in the project folder:

```
node --test
```

To publish a copy on GitHub Pages, open the repository's **Settings**, then **Pages**, choose **Deploy from a branch**, and select the `main` branch and the `/ (root)` folder.

## Sign conventions and units

| Quantity | Positive sense | Unit |
| --- | --- | --- |
| Normal stress σ, normal strain ε | Tension, extension | MPa, µε |
| Shear stress τ<sub>xy</sub> | Acts in +y on the face whose outward normal is +x (and in +x on the +y face) | MPa |
| Shear strain γ<sub>xy</sub> | Engineering shear strain. Positive when the right angle between +x and +y closes | µε |
| Plane angle θ | Anticlockwise from the x axis to the plane's outward normal x′ | degrees |
| Shear stress on the plane τ<sub>x′y′</sub> | Acts in +y′ on the x′ face, where y′ is 90° anticlockwise from x′ | MPa |
| Principal directions θ<sub>p1</sub>, θ<sub>p2</sub> | Anticlockwise from x (gauge a), reported between −90° and 90° | degrees |

θ gives the direction of the plane's *normal*. The plane itself lies at θ + 90°, so if a problem quotes the angle of the cut surface, subtract 90° before typing it in.

1 µε is a strain of 10⁻⁶.

**Mohr's circle** has σ positive to the right and τ positive *downward*. Point X is the x face (σ<sub>x</sub>, τ<sub>xy</sub>), Y is the y face (σ<sub>y</sub>, −τ<sub>xy</sub>), and P is the selected plane (σ<sub>x′</sub>, τ<sub>x′y′</sub>). Drawn this way, turning the element by θ moves P by 2θ in the same sense. This follows from the transformation equations, which can be written as

```math
\sigma_{x'} - \sigma_{\mathrm{avg}} = R\cos 2(\theta - \theta_{p1}), \qquad \tau_{x'y'} = -R\sin 2(\theta - \theta_{p1})
```

As θ increases, P moves anticlockwise only if positive τ is plotted downward. A checkbox under the circle plots it upward instead, and the turn on the circle then reverses.

## Equations: plane stress

The centre and radius of Mohr's circle are

```math
\sigma_{\mathrm{avg}} = \frac{\sigma_x + \sigma_y}{2}, \qquad R = \sqrt{\left(\frac{\sigma_x - \sigma_y}{2}\right)^2 + \tau_{xy}^2}
```

The principal stresses and their directions are

```math
\sigma_1 = \sigma_{\mathrm{avg}} + R, \qquad \sigma_2 = \sigma_{\mathrm{avg}} - R
```

```math
\theta_{p1} = \frac{1}{2}\mathrm{atan2}\left(\tau_{xy}, \frac{\sigma_x - \sigma_y}{2}\right), \qquad \theta_{p2} = \theta_{p1} \pm 90^\circ
```

`atan2` is the two-argument arctangent. The textbook form tan 2θ<sub>p</sub> = 2τ<sub>xy</sub>/(σ<sub>x</sub> − σ<sub>y</sub>) has two solutions 90° apart and does not say which one belongs to σ<sub>1</sub>. It also divides by zero when σ<sub>x</sub> = σ<sub>y</sub>. `atan2` looks at the signs of both terms, so θ<sub>p1</sub> is always the direction of σ<sub>1</sub>.

The maximum in-plane shear stress acts 45° from the principal planes, together with the average normal stress:

```math
\tau_{\mathrm{max}} = R = \frac{\sigma_1 - \sigma_2}{2}, \qquad \theta_{s} = \theta_{p1} \mp 45^\circ
```

The shear is +R at θ<sub>p1</sub> − 45° and −R at θ<sub>p1</sub> + 45°.

The stresses on the selected plane are

```math
\sigma_{x'} = \frac{\sigma_x + \sigma_y}{2} + \frac{\sigma_x - \sigma_y}{2}\cos 2\theta + \tau_{xy}\sin 2\theta
```

```math
\tau_{x'y'} = -\frac{\sigma_x - \sigma_y}{2}\sin 2\theta + \tau_{xy}\cos 2\theta
```

Two special situations are handled separately:

- **R = 0** (σ<sub>x</sub> = σ<sub>y</sub> and τ<sub>xy</sub> = 0). The circle is a point, there is no in-plane shear and every direction is principal. The application says so instead of reporting an arbitrary angle.
- **σ<sub>1</sub> and σ<sub>2</sub> have the same sign.** The third principal stress is zero, so the largest shear stress in the material is out of plane and equals half of the larger principal stress in magnitude. The application adds a note with this value, because τ<sub>max</sub> above is only the in-plane maximum.

## Equations: strain rosettes

A gauge at angle φ from the x axis reads

```math
\varepsilon(\varphi) = \varepsilon_x\cos^2\varphi + \varepsilon_y\sin^2\varphi + \gamma_{xy}\sin\varphi\cos\varphi
```

Three gauges give three equations for ε<sub>x</sub>, ε<sub>y</sub> and γ<sub>xy</sub>. Gauge a lies along x.

**Rectangular rosette (0°, 45°, 90°)**

```math
\varepsilon_x = \varepsilon_a, \qquad \varepsilon_y = \varepsilon_c, \qquad \gamma_{xy} = 2\varepsilon_b - \varepsilon_a - \varepsilon_c
```

**Delta rosette (0°, 60°, 120°)**

```math
\varepsilon_x = \varepsilon_a, \qquad \varepsilon_y = \frac{2\varepsilon_b + 2\varepsilon_c - \varepsilon_a}{3}, \qquad \gamma_{xy} = \frac{2(\varepsilon_b - \varepsilon_c)}{\sqrt{3}}
```

**Principal strains and directions.** Strain transforms like stress, with γ<sub>xy</sub>/2 in place of τ<sub>xy</sub>:

```math
\varepsilon_{1,2} = \frac{\varepsilon_x + \varepsilon_y}{2} \pm \sqrt{\left(\frac{\varepsilon_x - \varepsilon_y}{2}\right)^2 + \left(\frac{\gamma_{xy}}{2}\right)^2}, \qquad \theta_{p1} = \frac{1}{2}\mathrm{atan2}(\gamma_{xy}, \varepsilon_x - \varepsilon_y)
```

**Principal stresses.** For an isotropic, linear elastic material in plane stress, Hooke's law gives

```math
\sigma_1 = \frac{E}{1 - \nu^2}(\varepsilon_1 + \nu\varepsilon_2), \qquad \sigma_2 = \frac{E}{1 - \nu^2}(\varepsilon_2 + \nu\varepsilon_1)
```

These act along the principal strain directions. The application also reports σ<sub>x</sub>, σ<sub>y</sub> and τ<sub>xy</sub> = Gγ<sub>xy</sub> with G = E/[2(1 + ν)], and can open them in the plane stress tab. With E in GPa and strain in µε, the stresses are multiplied by 10⁻³ to give MPa.

![The strain rosette tab, with the gauge layout beside Mohr's circle of strain](docs/strain-rosette.png)

**Strain ellipse.** The rosette figure shows how a circle drawn on the surface changes shape under load. A point at (X, Y) moves to

```math
x = X + k\left(\varepsilon_x X + \frac{\gamma_{xy}}{2} Y\right), \qquad y = Y + k\left(\frac{\gamma_{xy}}{2} X + \varepsilon_y Y\right)
```

The axes of the ellipse are the principal strain directions. Real strains are far too small to see, so k enlarges them, and the figure states by how much.

## Colours and the header picture

The colours illustrate the results. No calculated value depends on them.

In photoelasticity, a clear plastic model is loaded between polarising filters and shows coloured fringes. The stress-optic law links the fringe order N at a point to the principal stresses there:

```math
N = \frac{\sigma_1 - \sigma_2}{f}
```

Here f is the stress difference that produces one fringe. The application picks a round value of f that gives a clear set of bands, and the colour scale under the header shows it. In a circular polariscope, light of wavelength λ passes with relative intensity

```math
I_{\mathrm{dark}} = \sin^2\left(\pi N \frac{\lambda_0}{\lambda}\right), \qquad I_{\mathrm{light}} = \cos^2\left(\pi N \frac{\lambda_0}{\lambda}\right)
```

with fringe orders counted at λ₀ = 546 nm. The application works this out for three wavelengths (612, 546 and 452 nm), which stand in for the red, green and blue of white light.

- **Mohr's circle.** A ring at distance ρ from the centre stands for a state whose maximum in-plane shear is ρ, so it has the colour for σ<sub>1</sub> − σ<sub>2</sub> = 2ρ. The rim is the actual state, and the stress element has the same colour as the rim.
- **Header picture.** A wide plate with a small round hole carries σ<sub>x</sub>, σ<sub>y</sub> and τ<sub>xy</sub> far from the hole. The stresses near the hole follow Kirsch's solution. At distance r and angle φ from the centre of a hole of radius a, with q = a²/r²,

```math
\sigma_r = \sigma_{\mathrm{avg}}(1 - q) + S(1 - 4q + 3q^2), \qquad \sigma_\varphi = \sigma_{\mathrm{avg}}(1 + q) - S(1 + 3q^2), \qquad \tau_{r\varphi} = T(1 + 2q - 3q^2)
```

```math
S = \frac{\sigma_x - \sigma_y}{2}\cos 2\varphi + \tau_{xy}\sin 2\varphi, \qquad T = -\frac{\sigma_x - \sigma_y}{2}\sin 2\varphi + \tau_{xy}\cos 2\varphi
```

The colour at each point comes from the diameter of the Mohr's circle there. Bands crowd together where the stress changes quickly, which is why they bunch up at the edge of the hole. Moving the pointer over the picture reads out the stress difference.

The disc in the hole stands for the plate before the hole was made. The applied stresses are the same everywhere in it, so it has one even colour, which is also the colour of the stress element. Its arrows lie along the principal directions. They point outward for tension and inward for compression, and the greater stress has the longer arrows.

## Assumptions and limits

- **Plane stress:** σ<sub>z</sub> = τ<sub>xz</sub> = τ<sub>yz</sub> = 0. This suits a thin plate loaded in its plane, or the free surface of a body, which is where strain gauges are bonded. The strain normal to the surface is generally not zero.
- **Material:** homogeneous, isotropic and linear elastic. Results are not valid after yielding or for composites and wood.
- **Strains are small**, and uniform over the area covered by the rosette.
- **Gauge readings are taken as already corrected** for temperature, transverse sensitivity and lead-wire resistance. The gauges are assumed to be bonded exactly at their nominal angles.
- **Accepted material values:** E > 0 and −1 < ν ≤ 0.5, the limits for a stable isotropic material.

## Validation

Five cases were worked by a different method from the one in the code, so that a mistake in the code's equations would show up as a difference.

| Quantity | Method in the code | Method in the hand calculation |
| --- | --- | --- |
| Principal stresses | Centre and radius of the circle | Roots of the characteristic equation |
| Principal directions | Half of `atan2` | Slope of the normal to the plane that carries no shear |
| Stresses on a plane | Double-angle equations | Traction vector on the plane (Cauchy), resolved along and across its normal |
| Rosette principal values | Through ε<sub>x</sub>, ε<sub>y</sub> and γ<sub>xy</sub>, then Hooke's law | Direct formulas in ε<sub>a</sub>, ε<sub>b</sub> and ε<sub>c</sub> |

Hand values carry two decimal places, so a difference of up to 0.005 is rounding. **All 37 values agree.** The Validation tab repeats this comparison live. The link under each heading opens the application with that case loaded.

### S1. Tension, compression and positive shear

[Open S1 in the application](https://zacheryotieno.github.io/streinalyzer/#S1)

Inputs: σ<sub>x</sub> = 90 MPa, σ<sub>y</sub> = −30 MPa, τ<sub>xy</sub> = 45 MPa, θ = 30°

| Quantity | Hand | Application | Difference |
| --- | ---: | ---: | ---: |
| σ<sub>1</sub> (MPa) | 105.00 | 105.0000 | 0.0000 |
| σ<sub>2</sub> (MPa) | −45.00 | −45.0000 | 0.0000 |
| θ<sub>p1</sub> (°) | 18.43 | 18.4349 | 0.0049 |
| θ<sub>p2</sub> (°) | −71.57 | −71.5651 | 0.0049 |
| τ<sub>max</sub> (MPa) | 75.00 | 75.0000 | 0.0000 |
| σ<sub>x′</sub> (MPa) | 98.97 | 98.9711 | 0.0011 |
| τ<sub>x′y′</sub> (MPa) | −29.46 | −29.4615 | −0.0015 |

Hand calculation:

1. Principal stresses are the roots of σ² − (σ<sub>x</sub> + σ<sub>y</sub>)σ + (σ<sub>x</sub>σ<sub>y</sub> − τ<sub>xy</sub>²) = 0. Here σ² − 60σ − 4725 = (σ − 105)(σ + 45) = 0, so σ<sub>1</sub> = 105.00 MPa and σ<sub>2</sub> = −45.00 MPa.
2. On a principal plane the shear is zero, which gives tan θ<sub>p1</sub> = (σ<sub>1</sub> − σ<sub>x</sub>)/τ<sub>xy</sub> = (105 − 90)/45 = 0.3333. So θ<sub>p1</sub> = 18.43° and θ<sub>p2</sub> = −71.57°.
3. τ<sub>max</sub> = (σ<sub>1</sub> − σ<sub>2</sub>)/2 = 75.00 MPa.
4. The selected plane has normal n = (cos 30°, sin 30°) = (0.866025, 0.500000). The traction on it is t<sub>x</sub> = 90(0.866025) + 45(0.500000) = 100.442 MPa and t<sub>y</sub> = 45(0.866025) − 30(0.500000) = 23.971 MPa.
5. σ<sub>x′</sub> = 100.442(0.866025) + 23.971(0.500000) = 98.97 MPa, and τ<sub>x′y′</sub> = −100.442(0.500000) + 23.971(0.866025) = −29.46 MPa.

### S2. Compression along x with negative shear

[Open S2 in the application](https://zacheryotieno.github.io/streinalyzer/#S2)

Inputs: σ<sub>x</sub> = −100 MPa, σ<sub>y</sub> = 50 MPa, τ<sub>xy</sub> = −40 MPa, θ = 110°

Here σ<sub>x</sub> < σ<sub>y</sub>, so ½ arctan[2τ<sub>xy</sub>/(σ<sub>x</sub> − σ<sub>y</sub>)] gives 14.04°, which is the direction of σ<sub>2</sub>. The case checks that the application reports the direction of σ<sub>1</sub>.

| Quantity | Hand | Application | Difference |
| --- | ---: | ---: | ---: |
| σ<sub>1</sub> (MPa) | 60.00 | 60.0000 | 0.0000 |
| σ<sub>2</sub> (MPa) | −110.00 | −110.0000 | 0.0000 |
| θ<sub>p1</sub> (°) | −75.96 | −75.9638 | −0.0038 |
| θ<sub>p2</sub> (°) | 14.04 | 14.0362 | −0.0038 |
| τ<sub>max</sub> (MPa) | 85.00 | 85.0000 | 0.0000 |
| σ<sub>x′</sub> (MPa) | 58.16 | 58.1648 | 0.0048 |
| τ<sub>x′y′</sub> (MPa) | −17.57 | −17.5673 | 0.0027 |

Hand calculation:

1. σ² + 50σ − 6600 = (σ − 60)(σ + 110) = 0, so σ<sub>1</sub> = 60.00 MPa and σ<sub>2</sub> = −110.00 MPa.
2. tan θ<sub>p1</sub> = (60 + 100)/(−40) = −4, so θ<sub>p1</sub> = −75.96° and θ<sub>p2</sub> = 14.04°.
3. τ<sub>max</sub> = (60 + 110)/2 = 85.00 MPa.
4. n = (cos 110°, sin 110°) = (−0.342020, 0.939693), t<sub>x</sub> = −100(−0.342020) − 40(0.939693) = −3.386 MPa, t<sub>y</sub> = −40(−0.342020) + 50(0.939693) = 60.665 MPa.
5. σ<sub>x′</sub> = −3.386(−0.342020) + 60.665(0.939693) = 58.16 MPa, and τ<sub>x′y′</sub> = 3.386(0.939693) + 60.665(−0.342020) = −17.57 MPa.

### S3. Pure shear

[Open S3 in the application](https://zacheryotieno.github.io/streinalyzer/#S3)

Inputs: σ<sub>x</sub> = 0, σ<sub>y</sub> = 0, τ<sub>xy</sub> = 40 MPa, θ = 15°

With σ<sub>x</sub> = σ<sub>y</sub> the fraction 2τ<sub>xy</sub>/(σ<sub>x</sub> − σ<sub>y</sub>) divides by zero. The case checks that the 45° directions are still found.

| Quantity | Hand | Application | Difference |
| --- | ---: | ---: | ---: |
| σ<sub>1</sub> (MPa) | 40.00 | 40.0000 | 0.0000 |
| σ<sub>2</sub> (MPa) | −40.00 | −40.0000 | 0.0000 |
| θ<sub>p1</sub> (°) | 45.00 | 45.0000 | 0.0000 |
| θ<sub>p2</sub> (°) | −45.00 | −45.0000 | 0.0000 |
| τ<sub>max</sub> (MPa) | 40.00 | 40.0000 | 0.0000 |
| σ<sub>x′</sub> (MPa) | 20.00 | 20.0000 | 0.0000 |
| τ<sub>x′y′</sub> (MPa) | 34.64 | 34.6410 | 0.0010 |

Hand calculation:

1. σ² − 1600 = 0, so σ<sub>1</sub> = 40.00 MPa and σ<sub>2</sub> = −40.00 MPa.
2. tan θ<sub>p1</sub> = (40 − 0)/40 = 1, so θ<sub>p1</sub> = 45.00° and θ<sub>p2</sub> = −45.00°.
3. τ<sub>max</sub> = (40 + 40)/2 = 40.00 MPa.
4. n = (cos 15°, sin 15°) = (0.965926, 0.258819), t<sub>x</sub> = 40(0.258819) = 10.353 MPa, t<sub>y</sub> = 40(0.965926) = 38.637 MPa.
5. σ<sub>x′</sub> = 10.353(0.965926) + 38.637(0.258819) = 20.00 MPa, and τ<sub>x′y′</sub> = −10.353(0.258819) + 38.637(0.965926) = 34.64 MPa.

### R1. Rectangular rosette on steel

[Open R1 in the application](https://zacheryotieno.github.io/streinalyzer/#R1)

Inputs: ε<sub>a</sub> = 520 µε, ε<sub>b</sub> = 310 µε, ε<sub>c</sub> = −200 µε, E = 200 GPa, ν = 0.30

| Quantity | Hand | Application | Difference |
| --- | ---: | ---: | ---: |
| ε<sub>x</sub> (µε) | 520.00 | 520.0000 | 0.0000 |
| ε<sub>y</sub> (µε) | −200.00 | −200.0000 | 0.0000 |
| γ<sub>xy</sub> (µε) | 300.00 | 300.0000 | 0.0000 |
| ε<sub>1</sub> (µε) | 550.00 | 550.0000 | 0.0000 |
| ε<sub>2</sub> (µε) | −230.00 | −230.0000 | 0.0000 |
| θ<sub>p1</sub> (°) | 11.31 | 11.3099 | −0.0001 |
| σ<sub>1</sub> (MPa) | 105.71 | 105.7143 | 0.0043 |
| σ<sub>2</sub> (MPa) | −14.29 | −14.2857 | 0.0043 |

Hand calculation:

1. From the gauge equation, ε<sub>x</sub> = 520.00 µε at 0° and ε<sub>y</sub> = −200.00 µε at 90°. At 45°, 310 = 520/2 − 200/2 + γ<sub>xy</sub>/2, so γ<sub>xy</sub> = 300.00 µε.
2. The direct rosette formula uses only the readings: ε<sub>1,2</sub> = (ε<sub>a</sub> + ε<sub>c</sub>)/2 ± √[(ε<sub>a</sub> − ε<sub>b</sub>)² + (ε<sub>b</sub> − ε<sub>c</sub>)²]/√2 = 160 ± √(210² + 510²)/√2 = 160 ± 390. So ε<sub>1</sub> = 550.00 µε and ε<sub>2</sub> = −230.00 µε.
3. tan θ<sub>p1</sub> = (ε<sub>1</sub> − ε<sub>x</sub>)/(γ<sub>xy</sub>/2) = 30/150 = 0.2, so θ<sub>p1</sub> = 11.31°.
4. The direct stress formula is σ<sub>1,2</sub> = (E/2){(ε<sub>a</sub> + ε<sub>c</sub>)/(1 − ν) ± [√2/(1 + ν)]√[(ε<sub>a</sub> − ε<sub>b</sub>)² + (ε<sub>b</sub> − ε<sub>c</sub>)²]} = 100 000 × (320/0.7 ± 780/1.3) × 10⁻⁶ = 45.714 ± 60.000. So σ<sub>1</sub> = 105.71 MPa and σ<sub>2</sub> = −14.29 MPa.
5. Hooke's law in reverse confirms it: ε<sub>1</sub> = (σ<sub>1</sub> − νσ<sub>2</sub>)/E = (105.714 + 0.30 × 14.286)/200 000 = 550 µε.

### R2. Delta rosette on aluminium

[Open R2 in the application](https://zacheryotieno.github.io/streinalyzer/#R2)

Inputs: ε<sub>a</sub> = −130 µε, ε<sub>b</sub> = 350 µε, ε<sub>c</sub> = 170 µε, E = 70 GPa, ν = 0.33

| Quantity | Hand | Application | Difference |
| --- | ---: | ---: | ---: |
| ε<sub>x</sub> (µε) | −130.00 | −130.0000 | 0.0000 |
| ε<sub>y</sub> (µε) | 390.00 | 390.0000 | 0.0000 |
| γ<sub>xy</sub> (µε) | 207.85 | 207.8461 | −0.0039 |
| ε<sub>1</sub> (µε) | 410.00 | 410.0000 | 0.0000 |
| ε<sub>2</sub> (µε) | −150.00 | −150.0000 | 0.0000 |
| θ<sub>p1</sub> (°) | 79.11 | 79.1066 | −0.0034 |
| σ<sub>1</sub> (MPa) | 28.32 | 28.3189 | −0.0011 |
| σ<sub>2</sub> (MPa) | −1.15 | −1.1548 | −0.0048 |

Hand calculation:

1. At 0°, ε<sub>x</sub> = −130.00 µε. At 60°, 350 = ε<sub>x</sub>/4 + 3ε<sub>y</sub>/4 + √3γ<sub>xy</sub>/4. At 120°, 170 = ε<sub>x</sub>/4 + 3ε<sub>y</sub>/4 − √3γ<sub>xy</sub>/4. Adding the last two gives 520 = −65 + 1.5ε<sub>y</sub>, so ε<sub>y</sub> = 390.00 µε. Subtracting them gives 180 = √3γ<sub>xy</sub>/2, so γ<sub>xy</sub> = 207.85 µε.
2. The direct rosette formula is ε<sub>1,2</sub> = (ε<sub>a</sub> + ε<sub>b</sub> + ε<sub>c</sub>)/3 ± (√2/3)√[(ε<sub>a</sub> − ε<sub>b</sub>)² + (ε<sub>b</sub> − ε<sub>c</sub>)² + (ε<sub>c</sub> − ε<sub>a</sub>)²] = 130 ± 0.47140 × √(480² + 180² + 300²) = 130 ± 280. So ε<sub>1</sub> = 410.00 µε and ε<sub>2</sub> = −150.00 µε.
3. tan θ<sub>p1</sub> = (ε<sub>1</sub> − ε<sub>x</sub>)/(γ<sub>xy</sub>/2) = 540/103.923 = 5.1962, so θ<sub>p1</sub> = 79.11°.
4. The direct stress formula is σ<sub>1,2</sub> = (E/3){(ε<sub>a</sub> + ε<sub>b</sub> + ε<sub>c</sub>)/(1 − ν) ± [√2/(1 + ν)]√[(ε<sub>a</sub> − ε<sub>b</sub>)² + (ε<sub>b</sub> − ε<sub>c</sub>)² + (ε<sub>c</sub> − ε<sub>a</sub>)²]} = 23 333.3 × (390/0.67 ± 840/1.33) × 10⁻⁶ = 13.5821 ± 14.7368. So σ<sub>1</sub> = 28.32 MPa and σ<sub>2</sub> = −1.15 MPa.
5. Hooke's law in reverse confirms it: ε<sub>1</sub> = (σ<sub>1</sub> − νσ<sub>2</sub>)/E = (28.319 + 0.33 × 1.155)/70 000 = 410 µε.

### Automated tests

`node --test` repeats the five cases above and checks general properties over 125 combinations of positive, negative and zero inputs:

- the reported θ<sub>p1</sub> always carries σ<sub>1</sub> and no shear
- the maximum shear planes carry ±τ<sub>max</sub> and the average normal stress
- σ<sub>x′</sub> + σ<sub>y′</sub> equals σ<sub>x</sub> + σ<sub>y</sub> on every pair of perpendicular planes
- equal biaxial stress reports no unique direction
- both rosette types recover the strain state that produced their readings
- principal stresses found from strain match those found from σ<sub>x</sub>, σ<sub>y</sub> and τ<sub>xy</sub>
- the header picture matches Kirsch's equations, including the stress of three times the applied tension beside the hole
- every fraction, root and bracket of the hand working reaches the page

## Code structure

| File | Purpose |
| --- | --- |
| `index.html` | Page content and input fields |
| `css/style.css` | Appearance, including the phone layout and the light field |
| `js/mechanics.js` | Every stress and strain equation, with no page code |
| `js/validation.js` | Hand-worked cases and the comparison with the application |
| `js/format.js` | Number formatting, and equations with fractions and roots |
| `js/fringes.js` | Fringe colours and the header picture |
| `js/figures.js` | Draws Mohr's circle, the stress element and the rosette as SVG |
| `js/app.js` | Reads the inputs, calls the equations and updates the page |
| `tests/mechanics.test.js` | Automated tests |
| `fonts/` | DynaPuff, Sofia Sans and STIX Two Text, with their SIL Open Font Licences |

Every change follows one path. `app.js` reads the fields, `mechanics.js` calculates, and the figures glide to the new state. Every frame of that movement is worked out again from the moving stresses, and the last one uses the exact values. The input fields are the only place where the current values are held, so the figures cannot disagree with the numbers. The last inputs are remembered in the browser and are not sent anywhere.

## Acknowledgement

This application was developed with AI assistance (Claude), which the exercise permits.
