import Convert from 'ansi-to-html';
export const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
export const text = (tag: string, value: unknown, className = '') => {
  const e = document.createElement(tag);
  e.textContent =
    typeof value === 'object'
      ? JSON.stringify(value, null, 2)
      : String(value ?? '');
  e.className = className;
  return e;
};
export function safeUrl(value: string, media = false): string | undefined {
  const raw = value.trim();
  if (!raw || /[\u0000-\u001f\u007f]/.test(raw)) return;
  if (/^data:/i.test(raw))
    return media &&
      /^data:(?:image\/[a-z0-9.+-]+|video\/[a-z0-9.+-]+|application\/(?:pdf|octet-stream)|text\/plain)(?:;[a-z0-9=.+-]+)*;base64,/i.test(
        raw
      )
      ? raw
      : undefined;
  try {
    const url = new URL(raw, document.baseURI);
    return ['http:', 'https:', 'file:'].includes(url.protocol)
      ? raw
      : undefined;
  } catch {
    return;
  }
}
export function link(label: string, href: string, className = '') {
  const target = safeUrl(href, true);
  if (!target) return text('span', label, className);
  const a = document.createElement('a');
  a.textContent = label;
  a.href = target;
  a.className = className;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}
export function richText(value: unknown) {
  const result = document.createElement('span');
  if (typeof value !== 'string') {
    result.textContent =
      typeof value === 'object' ? JSON.stringify(value) : String(value ?? '');
    return result;
  }
  const source = document.createElement('template');
  source.innerHTML = value;
  const allowed = new Set([
    'A',
    'B',
    'STRONG',
    'I',
    'EM',
    'CODE',
    'BR',
    'SPAN',
    'P',
    'UL',
    'OL',
    'LI',
  ]);
  const append = (node: Node, parent: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      parent.appendChild(document.createTextNode(node.textContent || ''));
      return;
    }
    if (!(node instanceof Element)) return;
    if (
      ['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'IMG', 'SVG'].includes(
        node.tagName
      )
    )
      return;
    const next = allowed.has(node.tagName)
      ? document.createElement(node.tagName.toLowerCase())
      : document.createElement('span');
    if (node.tagName === 'A') {
      const href = safeUrl(node.getAttribute('href') || '');
      if (href) {
        (next as HTMLAnchorElement).href = href;
        (next as HTMLAnchorElement).target = '_blank';
        (next as HTMLAnchorElement).rel = 'noopener noreferrer';
      }
    }
    node.childNodes.forEach((child) => append(child, next));
    parent.appendChild(next);
  };
  source.content.childNodes.forEach((child) => append(child, result));
  return result;
}
export function ansi(value: string) {
  const pre = document.createElement('pre');
  pre.className = 'ansi-log';
  // Only converter-generated markup reaches innerHTML. Test content is escaped first.
  const escaped = value.replace(
    /[&<>"']/g,
    (char) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        char
      ]!
  );
  pre.innerHTML = new Convert({
    fg: 'var(--text)',
    bg: 'var(--soft)',
    newline: false,
    colors: {
      1: 'var(--ansi-red)',
      2: 'var(--ansi-green)',
      3: 'var(--ansi-yellow)',
      4: 'var(--ansi-blue)',
      5: 'var(--ansi-magenta)',
      6: 'var(--ansi-cyan)',
    },
  }).toHtml(escaped);
  return pre;
}
export function svg(tag: string, attrs: Record<string, string | number> = {}) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  Object.entries(attrs).forEach(([key, value]) =>
    node.setAttribute(key, String(value))
  );
  return node;
}
