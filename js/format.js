/*
 * format.js: how numbers and symbols are written on the page and in the figures.
 *
 * Equations are typed as plain text and converted here:
 *   σ_x  τ_{x′y′}   symbol with a subscript
 *   *E*             Latin letter used as a variable
 *   10^{−6}         power
 *   {a + b}/{2}     fraction, with a + b above 2
 *   √{a + b}        root of everything in the braces
 * Brackets with a fraction between them grow to its height.
 */
const Format = (() => {
  /* Fixed decimals with a proper minus sign, and never "−0.00". */
  function num(value, places = 2) {
    const text = value.toFixed(places);
    return Number(text) === 0 ? text.replace("-", "") : text.replace("-", "−");
  }

  /* Shorter version for figure labels: two decimals, or fewer once the number has more
     than the given count of figures. */
  function short(value, figures) {
    const whole = Math.max(1, Math.floor(Math.log10(Math.abs(value) || 1)) + 1);
    return num(value, Math.min(2, Math.max(0, figures - whole)));
  }

  /* An input value as it was typed, to at most four decimals. */
  const plain = (value) => String(Number(value.toFixed(4))).replace("-", "−");

  /* The same, bracketed when negative, for substitution into an equation. `write` can be num
     instead, for a value that was calculated. */
  function bracket(value, write = plain) {
    const text = write(value);
    return text.startsWith("−") ? `(${text})` : text;
  }

  /* Subscripts that name an axis or gauge are italic. Descriptive ones (1, max, p1) are upright. */
  const italicSubscript = (s) => /^[xyabc′]+$/.test(s);

  /* The bar of a fraction or root does the work of brackets and a slash, so these are out of
     sight. Screen readers and copied text still need them, or (a + b)/2 would become a + b 2. */
  const unseen = (s) => `<span class="unseen">${s}</span>`;
  const single = (html) => /^[^\s−\/]+$/.test(html.replace(/<[^>]*>/g, ""));
  const group = (html) => (single(html) ? html : unseen("(") + html + unseen(")"));

  /* A sign, bracket or comma stays on the same line as the fraction or root that it touches. */
  const keep = (before, html, after) => (before || after ? `<span class="keep">${before}${html}${after}</span>` : html);

  const fraction = (_, before, above, below, after = "") =>
    keep(before, `<span class="frac"><span>${group(above)}</span><span>${unseen("/")}${group(below)}</span></span>`, after);

  /* The root sign is a line that stretches to the height of what it covers. */
  const root = (_, inside, after = "") =>
    keep("", `<span class="root"><svg viewBox="0 0 10 20" preserveAspectRatio="none" aria-hidden="true"><path d="M0 12.4 2.3 11.2 5.2 20 10 0h.6" vector-effect="non-scaling-stroke"/></svg><span>${unseen("√")}${group(inside)}</span></span>`, after);

  /* Goes through the equation with a list of the brackets that are open. A fraction marks all of
     them, and a marked pair is drawn tall, with any power of 2 beside its top corner. */
  function growBrackets(html) {
    const parts = html.split(/(<span class="(?:frac">|unseen">[()]<\/span>)|[()[\]])/); // unseen ones are passed over
    const open = [];
    parts.forEach((part, i) => {
      if (part === '<span class="frac">') open.forEach((bracket) => (bracket.tall = true));
      else if (part === "(" || part === "[") open.push({ at: i, tall: false });
      else if (part === ")" || part === "]") {
        const { at, tall } = open.pop() || {};
        if (tall) for (const k of [at, i]) parts[k] = `<span class="tall">${parts[k]}</span>`;
        if (tall) parts[i + 1] = parts[i + 1].replace(/^²/, '<span class="high">²</span>');
      }
    });
    return parts.join("");
  }

  /* Equation text to HTML. The unit µε stays upright; every other Greek letter is a symbol. */
  function typeset(text) {
    let html = text
      .replace(/(\d) (?=MPa|GPa|µε|\d{3})/g, "$1\u00a0") // keep a number on one line with its unit
      .replace(/\*(\w+)\*/g, "<i>$1</i>")
      .replace(/µε|[α-ω]/g, (s) => (s === "µε" ? s : `<i>${s}</i>`))
      .replace(/\^\{([^}]+)\}/g, "<sup>$1</sup>")
      .replace(/_(?:\{([^}]+)\}|([A-Za-z0-9]+))/g, (_, braced, bare) => {
        const s = braced || bare;
        return `<sub>${italicSubscript(s) ? `<i>${s}</i>` : s}</sub>`;
      });

    // The braces that are left belong to fractions and roots. The innermost are built first.
    for (let before = ""; before !== html; ) {
      before = html;
      html = html
        .replace(/([−([]?)\{([^{}]*)\}\/\{([^{}]*)\}([)\]]²?|[,.])?/g, fraction)
        .replace(/√\{([^{}]*)\}([)\]]²?|[,.])?/g, root);
    }
    return growBrackets(html);
  }

  /* One symbol for an SVG label, followed by ordinary text. */
  function svgSymbol(symbol, rest = "") {
    const [, factor, base, braced, bare] = symbol.match(/^([\d½]*)([^_]+)(?:_(?:\{([^}]+)\}|(.+)))?$/);
    const sub = braced || bare;
    const lowered = sub ? `<tspan class="sub${italicSubscript(sub) ? " sym" : ""}" dy="4">${sub}</tspan>` : "";
    const after = rest ? `<tspan dy="${sub ? -4 : 0}" dx="3">${rest}</tspan>` : "";
    return `${factor}<tspan class="sym">${base}</tspan>${lowered}${after}`;
  }

  /* Greek letters inside a longer SVG text, such as an axis title. */
  const svgTypeset = (text) =>
    text.replace(/µε|[α-ω]/g, (s) => (s === "µε" ? s : `<tspan class="sym">${s}</tspan>`));

  return { num, short, plain, bracket, typeset, svgSymbol, svgTypeset };
})();

if (typeof module !== "undefined") module.exports = Format;
