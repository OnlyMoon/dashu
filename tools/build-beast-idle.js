// Bake the idle cycle once, so phones only play a sprite sheet.
// Run with node tools/build-beast-idle.js (requires ImageMagick).
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const dir = path.resolve(__dirname, '../assets/court');
const size = 256;
const source = execFileSync('convert', [
  path.join(dir, 'beast-frames.png'), '-crop', '256x256+0+758', '+repage', '-depth', '8', 'rgba:-',
]);
// Five columns give exact 25% CSS steps, avoiding subpixel drift between cells.
const columns = 5;
const atlas = Buffer.alloc(size * size * 4 * columns * 6);

function smooth(t) {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
}

// Bilinear sampling with alpha weighting keeps the dark mane edges clean.
function sample(x, y, dest) {
  const left = Math.floor(x), top = Math.floor(y);
  if (left < 0 || top < 0 || left >= size - 1 || top >= size - 1) return;
  const u = x - left, v = y - top;
  let a = 0, r = 0, g = 0, b = 0;
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < 2; i++) {
      const p = ((top+j)*size + left+i)*4;
      const w = (i ? u : 1-u) * (j ? v : 1-v) * source[p+3];
      a += w;
      r += w * source[p];
      g += w * source[p+1];
      b += w * source[p+2];
    }
  }
  if (!a) return;
  atlas[dest] = Math.round(r/a);
  atlas[dest+1] = Math.round(g/a);
  atlas[dest+2] = Math.round(b/a);
  atlas[dest+3] = Math.round(a);
}

for (let frame = 0; frame < 24; frame++) {
  const phase = frame * Math.PI / 12;
  const breath = Math.sin(phase);
  const origin = (Math.floor(frame/columns) * columns * size + frame%columns) * size;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Head follows shoulders as a unit. Motion falls to zero above the paws.
      const chest = smooth((195-y)/75) * smooth((x-70)/85);
      const mane = smooth((176-x)/55) * smooth((x-85)/25) * smooth((120-y)/36);
      const tail = smooth((101-x)/71) * smooth((185-y)/46);
      const swing = tail * Math.sin(phase - 1.1 + x/100);
      const flutter = mane * Math.sin(phase - 0.8);
      const dx = 0.7*chest*breath + 1.5*flutter + 2*swing;
      const dy = 2.4*chest*breath + 1.8*flutter + 8*swing;
      sample(x-dx, y+dy, (origin + y*size*columns + x)*4);
    }
  }
}
execFileSync('convert', ['-size', '1280x1536', '-depth', '8', 'rgba:-',
  '-define', 'webp:lossless=true', path.join(dir, 'beast-idle.webp')], {input:atlas});
