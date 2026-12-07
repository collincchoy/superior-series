/** SVG checks shared by the art tests (they run in node, with no DOMParser). */

/**
 * A tiny XML well-formedness check (the tests run in node, with no DOMParser):
 * every tag closes in order, attributes are quoted, and there's one root element.
 * Returns the problem, or null when the document is fine.
 */
export function xmlProblem(src: string): string | null {
  const body = src
    .replace(/<\?xml[\s\S]*?\?>/g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .trim();
  const stack: string[] = [];
  let roots = 0;
  const tag = /<(\/?)([A-Za-z][\w:.-]*)((?:\s+[\w:.-]+\s*=\s*(?:"[^"<]*"|'[^'<]*'))*)\s*(\/?)>/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = tag.exec(body)) !== null) {
    const between = body.slice(last, m.index);
    if (between.includes("<")) return `bad markup near: ${between.slice(between.indexOf("<"), between.indexOf("<") + 40)}`;
    if (stack.length === 0 && between.trim() !== "") return "text outside the root element";
    last = tag.lastIndex;
    const [, closing, name, , selfClosing] = m;
    if (closing) {
      const open = stack.pop();
      if (open !== name) return `</${name}> closes <${open ?? "nothing"}>`;
      continue;
    }
    if (stack.length === 0) roots++;
    if (!selfClosing) stack.push(name);
  }
  if (body.slice(last).trim() !== "") return "trailing content after the root element";
  if (stack.length) return `unclosed <${stack[stack.length - 1]}>`;
  if (roots !== 1) return `expected one root element, found ${roots}`;
  return null;
}

/** Features Safari 12 can't draw; returns what it found (empty when fine). */
export function safariProblems(src: string): string[] {
  const found: string[] = [];
  const banned = /var\(--|mix-blend-mode|<foreignObject|<feTurbulence|<feDisplacementMap|paint-order|vector-effect/g;
  for (const m of src.match(banned) ?? []) found.push(m);
  // filters, if any, are only gaussian blur
  for (const p of src.match(/<fe[A-Za-z]+/g) ?? []) if (p !== "<feGaussianBlur") found.push(p);
  // href without xlink: is SVG2-only
  if (/<use[^>]*\shref=/.test(src)) found.push("<use href>");
  return found;
}
