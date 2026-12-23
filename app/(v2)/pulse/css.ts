import type { CSSProperties } from 'react';

const cache = new Map<string, CSSProperties>();

/** Inline CSS text -> React style object, so the design's style strings can be kept verbatim. */
export function css(text: string): CSSProperties {
  const hit = cache.get(text);
  if (hit) return hit;
  const out: Record<string, string> = {};
  for (const decl of text.split(';')) {
    const i = decl.indexOf(':');
    if (i < 0) continue;
    const name = decl.slice(0, i).trim();
    const value = decl.slice(i + 1).trim();
    if (!name || !value) continue;
    // -webkit-mask -> WebkitMask, font-size -> fontSize
    out[name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase())] = value;
  }
  if (cache.size > 2000) cache.clear(); // live widths / heights make new strings over time
  cache.set(text, out as CSSProperties);
  return out as CSSProperties;
}
