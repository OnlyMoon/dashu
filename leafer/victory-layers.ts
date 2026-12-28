import type { Brush } from './draw'

type Contour = (c: CanvasRenderingContext2D) => void
// The silhouette is shared by the stationary holdout and the moving cutout.
function swing(b: Brush, outline: Contour, x: number, y: number, angle: number, clear = false) {
  const c = b.c
  if (clear) {
    c.save()
    c.beginPath()
    outline(c)
    c.closePath()
    c.clip()
    b.img('rigBack', 390, 435, 340, 210)
    c.restore()
  }
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.translate(-x, -y)
  c.beginPath()
  outline(c)
  c.closePath()
  c.clip()
  const size = clear ? 148 : 260
  const left = Math.max(0, x - size)
  const top = y - size
  const width = Math.min(780 - left, x + size - left)
  c.drawImage(b.images.ascension, left, top, width, size * 2, left, top, width, size * 2)
  c.restore()
}

function leftEar(c: CanvasRenderingContext2D) {
  c.moveTo(283, 533)
  c.bezierCurveTo(251, 514, 232, 457, 244, 402)
  c.bezierCurveTo(279, 424, 319, 423, 351, 442)
  c.bezierCurveTo(329, 465, 318, 504, 283, 533)
}

function rightEar(c: CanvasRenderingContext2D) {
  c.moveTo(416, 436)
  c.quadraticCurveTo(469, 379, 506, 343)
  c.quadraticCurveTo(529, 390, 536, 442)
  c.lineTo(512, 432)
  c.lineTo(505, 453)
  c.quadraticCurveTo(463, 447, 416, 436)
}

function leftHair(c: CanvasRenderingContext2D) {
  c.moveTo(225, 645)
  c.bezierCurveTo(154, 660, 136, 606, 79, 623)
  c.bezierCurveTo(36, 636, 11, 654, 7, 697)
  c.bezierCurveTo(30, 633, 75, 639, 109, 682)
  c.bezierCurveTo(151, 733, 176, 702, 222, 665)
  c.quadraticCurveTo(163, 697, 127, 672)
  c.quadraticCurveTo(178, 688, 225, 645)
}

function rightHair(c: CanvasRenderingContext2D) {
  c.moveTo(556, 633)
  c.bezierCurveTo(601, 654, 666, 627, 687, 698)
  c.bezierCurveTo(749, 642, 784, 714, 746, 749)
  c.bezierCurveTo(767, 695, 719, 669, 668, 734)
  c.quadraticCurveTo(639, 717, 599, 725)
  c.bezierCurveTo(654, 700, 595, 672, 556, 633)
}

function leftSleeve(c: CanvasRenderingContext2D) {
  c.moveTo(215, 688)
  c.bezierCurveTo(166, 711, 132, 776, 90, 785)
  c.bezierCurveTo(40, 793, 25, 840, -35, 852)
  c.lineTo(-35, 950)
  c.quadraticCurveTo(93, 896, 149, 844)
  c.quadraticCurveTo(170, 782, 215, 688)
}

function rightSleeve(c: CanvasRenderingContext2D) {
  c.moveTo(648, 762)
  c.bezierCurveTo(696, 804, 729, 726, 767, 724)
  c.quadraticCurveTo(721, 762, 815, 790)
  c.lineTo(815, 906)
  c.bezierCurveTo(752, 826, 713, 794, 663, 825)
  c.quadraticCurveTo(691, 801, 648, 762)
}

// A quick ear flick with a smaller rebound. Both sides relax before the next loop.
function flick(ms: number) {
  if (ms < 0 || ms >= 700) return 0
  const phase = ms / 700
  return Math.sin(phase * Math.PI * 2) * Math.sin(phase * Math.PI) * (1 - phase)
}

export function dressAndEars(b: Brush, ms: number) {
  const c = b.c
  const phase = ms * Math.PI / 2400
  const wind = (lag: number) => Math.sin(phase * 2 - lag) * 0.72 + Math.sin(phase - lag) * 0.28
  // Keep the fringe, flower and hairline in front of the ear roots.
  c.save()
  c.beginPath()
  c.moveTo(175, 318)
  c.lineTo(592, 318)
  c.lineTo(577, 401)
  c.lineTo(534, 440)
  c.lineTo(511, 430)
  c.lineTo(500, 449)
  c.quadraticCurveTo(418, 398, 349, 442)
  c.quadraticCurveTo(306, 506, 265, 541)
  c.lineTo(175, 541)
  c.clip()
  swing(b, leftEar, 311, 479, 0.096 * wind(0) - 0.48 * flick(ms - 360), true)
  swing(b, rightEar, 480, 425, -0.106 * wind(0.44) + 0.49 * flick(ms - 690) + 0.36 * flick(ms - 3270), true)
  c.restore()

  swing(b, leftHair, 212, 656, 0.143 * wind(0.51))
  swing(b, rightHair, 591, 676, -0.137 * wind(1.08))

  // Book and arms are stationary occluders in front of the loose silk.
  c.save()
  c.beginPath()
  c.moveTo(0, 679)
  c.lineTo(182, 679)
  c.lineTo(213, 757)
  c.lineTo(113, 846)
  c.lineTo(143, 960)
  c.lineTo(0, 960)
  c.closePath()
  c.moveTo(666, 695)
  c.lineTo(780, 695)
  c.lineTo(780, 941)
  c.lineTo(653, 847)
  c.lineTo(680, 812)
  c.closePath()
  c.clip()
  swing(b, leftSleeve, 204, 735, 0.072 * wind(0.84))
  swing(b, rightSleeve, 669, 790, -0.113 * wind(1.43))
  c.restore()
}
