import type { Brush } from './draw'

// Two front locks, traced at the same 780 × 1170 scale as the arm rig.
// Anchor the roots under the jaw and keep the bell, tassel and brooch outside the paths.
function left(c: CanvasRenderingContext2D) {
  c.moveTo(330, 611)
  c.bezierCurveTo(367, 612, 420, 622, 394, 666)
  c.bezierCurveTo(424, 677, 426, 707, 400, 733)
  c.bezierCurveTo(383, 741, 380, 764, 391, 760)
  c.bezierCurveTo(377, 768, 375, 749, 382, 739)
  c.bezierCurveTo(351, 753, 363, 771, 385, 776)
  c.bezierCurveTo(364, 779, 349, 771, 350, 756)
  c.quadraticCurveTo(338, 768, 348, 781)
  c.bezierCurveTo(326, 756, 354, 733, 379, 716)
  c.quadraticCurveTo(366, 710, 345, 713)
  c.bezierCurveTo(383, 705, 381, 673, 364, 648)
  c.quadraticCurveTo(352, 624, 330, 620)
}
function right(c: CanvasRenderingContext2D) {
  c.moveTo(529, 654)
  c.bezierCurveTo(554, 656, 599, 674, 581, 698)
  c.bezierCurveTo(576, 710, 557, 711, 572, 724)
  c.bezierCurveTo(548, 725, 521, 769, 545, 793)
  c.bezierCurveTo(521, 790, 513, 749, 548, 720)
  c.bezierCurveTo(569, 703, 537, 680, 529, 654)
}

function lock(b: Brush, trace: typeof left, x: number, y: number, lift: number, tilt: number) {
  const c = b.c
  c.save()
  c.translate(x, y - lift)
  c.rotate(tilt)
  c.translate(-x, -y)
  c.beginPath()
  trace(c)
  c.closePath()
  c.clip()
  c.drawImage(b.images.ascension, 310, 600, 360, 210, 310, 600, 360, 210)
  c.restore()
}

export function breatheHair(b: Brush, ms: number) {
  const c = b.c
  // Uncover only the areas swept by the loose ends. Keep roots over the original hair.
  c.save()
  c.beginPath()
  left(c)
  c.closePath()
  right(c)
  c.closePath()
  c.clip()
  c.beginPath()
  c.rect(330, 673, 100, 136)
  c.rect(514, 710, 116, 115)
  c.clip()
  b.img('hairBack', 485, 705, 330, 210)
  c.restore()

  // One slow inhale per idle cycle. The tips trail the lift, then settle under gravity.
  const phase = (2 * Math.PI * ms) / 4800
  const rise = (delay: number) => (1 - Math.cos(phase - delay)) / 2
  lock(b, left, 383, 657, 2.2 * rise(0), 0.049 * rise(0.26))
  lock(b, right, 558, 690, 2.8 * rise(0.19), -0.058 * rise(0.48))
}
