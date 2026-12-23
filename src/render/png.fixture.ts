import { expect } from 'vitest';

/** For the tests only: the pixels of an 8-bit RGBA, non-interlaced PNG data URI (what the stills are), without a DOM. */
export async function decode(uri: string) {
  const b = Uint8Array.from(atob(uri.slice(uri.indexOf(',') + 1)), c => c.charCodeAt(0)), v = new DataView(b.buffer), idat: BlobPart[] = [];
  expect([...b.slice(24, 29)]).toEqual([8, 6, 0, 0, 0]);
  for (let i = 8; i < b.length; i += 12 + v.getUint32(i)) if (String.fromCharCode(...b.slice(i + 4, i + 8)) === 'IDAT') idat.push(b.slice(i + 8, i + 8 + v.getUint32(i)));
  const raw = new Uint8Array(await new Response(new Blob(idat).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  const n = v.getUint32(16) * 4, h = v.getUint32(20), out = new Uint8Array(n * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < n; x++) {
    const o = y * n + x, a = x > 3 ? out[o - 4] : 0, u = y ? out[o - n] : 0, c = x > 3 && y ? out[o - n - 4] : 0, p = a + u - c, pa = Math.abs(p - a), pu = Math.abs(p - u), pc = Math.abs(p - c);
    out[o] = raw[y * (n + 1) + x + 1] + [0, a, u, (a + u) >> 1, pa <= pu && pa <= pc ? a : pu <= pc ? u : c][raw[y * (n + 1)]];
  }
  return out;
}
