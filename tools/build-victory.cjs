// Offline only: npm install --prefix /tmp/rig @napi-rs/canvas@1.2.1
// NODE_PATH=/tmp/rig/node_modules node tools/build-victory.cjs [PNG export folder]
const { createCanvas, loadImage, Path2D } = require('@napi-rs/canvas')
const { writeFileSync, mkdirSync } = require('node:fs')
const folder = process.argv[2]
const assets = 'assets/court/'
const canvas = () => createCanvas(780, 1170)
const parts = {}
function layer(name, source, outline) {
  const image = (parts[name] = canvas())
  const c = image.getContext('2d')
  if (outline) c.clip(new Path2D(outline))
  c.drawImage(source, 0, 0)
  return c
}
function patch(c, outline, img, ...rect) {
  c.save()
  c.clip(new Path2D(outline))
  c.drawImage(img, ...rect)
  c.restore()
}
async function build() {
  const [art, sky, arm, hair, blink] = await Promise.all(
    ['ascension', 'victory-sky', 'arm-back', 'hair-back', 'blink'].map((n) =>
      loadImage(assets + n + '.webp'),
    ),
  )
  layer('sky', sky)
  const base = canvas(),
    c = base.getContext('2d')
  c.drawImage(art, 0, 0)
  // Fill only beneath moving parts. The old arm plate includes a second ear above y=540.
  patch(c, 'M143 542 L234 540 289 586 304 668 Q307 699 267 713 L220 672 Z', arm, 106, 420, 246, 305)
  const curlL =
    'M330 611 C367 612 420 622 394 666 C424 677 426 707 400 733 C383 741 380 764 391 760 C377 768 375 749 382 739 C351 753 363 771 385 776 C364 779 349 771 350 756 Q338 768 348 781 C326 756 354 733 379 716 Q366 710 345 713 C383 705 381 673 364 648 Q352 624 330 620Z'
  const curlR =
    'M529 654 C554 656 599 674 581 698 C576 710 557 711 572 724 C548 725 521 769 545 793 C521 790 513 749 548 720 C569 703 537 680 529 654Z'
  c.save()
  c.beginPath()
  c.rect(330, 678, 100, 135)
  c.rect(514, 711, 110, 113)
  c.clip()
  patch(c, curlL + curlR, hair, 320, 600, 330, 210)
  c.restore()
  layer(
    'maneL',
    base,
    'M335 522 Q304 541 272 565 Q239 647 171 598 Q153 582 135 585 Q153 588 171 605 Q184 622 210 632 Q190 630 172 625 C74 600 0 650 8 706 L0 714 V854 H244 L338 676Z',
  )
  layer(
    'maneR',
    base,
    'M505 545 Q592 550 622 636 C676 654 696 671 684 685 Q770 650 780 749 V850 H564 L490 656Z',
  )
  layer(
    'earL',
    art,
    'M244 403 Q253 414 282 418 L276 414 312 427 306 422 333 433 329 427 356 448 322 515 285 536 273 526 272 518 264 515 270 511 255 506 260 502 Q239 465 244 430 L241 416 246 420Z',
  )
  layer(
    'earR',
    art,
    'M418 433 Q432 410 451 396 L448 402 474 374 470 383 495 352 494 361 502 346 509 360 511 354 Q528 392 533 425 L539 420 531 435 531 465 433 462Z',
  )
  layer('sleeveL', base, 'M270 647 C176 662 172 760 107 782 Q47 784 0 838 V890 H214 L325 726Z')
  layer('sleeveR', base, 'M563 751 Q645 695 693 772 L697 819 Q741 806 780 841 V895 H581Z')
  layer(
    'dress',
    base,
    'M273 618 L499 584 612 709 Q690 735 673 822 L668 881 103 883 Q162 798 169 770 Q184 687 273 618Z',
  )
  layer(
    'head',
    base,
    'M273 569 C260 554 297 536 310 498 Q354 436 396 436 L506 447 564 524 Q569 612 628 650 C570 690 518 661 481 635 Q470 658 430 641 L402 636 C361 630 305 585 263 629 Q287 598 273 569Z',
  )
  layer(
    'fringe',
    art,
    'M260 575 Q315 516 324 471 Q345 428 375 429 C350 399 415 369 431 409 C405 380 369 410 393 429 Q406 411 430 419 L498 449 556 530 Q492 536 436 469 L440 503 451 519 420 510 431 525 Q392 519 376 481 Q352 572 260 575Z',
  )
  layer(
    'flower',
    art,
    'M466 457 L493 461 493 450 503 453 510 432 524 451 Q537 432 558 430 L550 445 583 439 573 466 Q631 497 574 507 L596 521 571 519 612 549 583 545 Q655 570 642 616 L623 599 Q630 570 603 567 L576 560 Q588 595 624 611 L648 642 Q605 627 579 592 548 627 553 557 531 505 Q497 512 466 457Z',
  )
  layer('curlL', art, curlL)
  layer('curlR', art, curlR)
  layer(
    'arm',
    art,
    'M205 570 Q221 551 238 560 C252 610 291 651 290 685 Q287 699 269 711 C231 699 225 634 205 570Z',
  )
  layer(
    'paw',
    art,
    'M201 574 L195 559 184 542 C155 534 145 506 164 490 Q171 472 188 469 C201 449 222 457 230 471 C262 490 228 506 240 527 L238 543 244 562 Q221 558 205 576Z',
  )
  layer('restArm', art, 'M446 855 Q447 821 503 818 L607 764 Q632 771 624 802 L545 844 Q495 876 446 855Z')
  layer(
    'book',
    art,
    'M0 866 L121 858 Q132 838 201 843 L228 826 Q310 844 380 879 Q403 849 511 842 L598 833 639 847 780 863 V1170 H0Z',
  )
  // Use an unclipped surface for the closed eyelids.
  const lids = (parts.eyes = canvas())
  const e = lids.getContext('2d')
  e.beginPath()
  e.ellipse(378, 554, 32, 19, -0.34, 0, 2 * Math.PI)
  e.moveTo(498, 524)
  e.ellipse(467, 530, 32, 18, -0.15, 0, 2 * Math.PI)
  e.clip()
  e.drawImage(blink, 338, 498, 168, 80)
  // Remove covered pixels, retaining a small underlap at moving edges.
  function behind(back, front, margin) {
    const mask = canvas(),
      m = mask.getContext('2d')
    m.drawImage(parts[front], 0, 0)
    m.globalCompositeOperation = 'destination-in'
    for (const [x, y] of [
      [0, margin],
      [0, -margin],
      [margin, 0],
      [-margin, 0],
    ])
      m.drawImage(parts[front], x, y)
    const dst = parts[back].getContext('2d')
    dst.globalCompositeOperation = 'destination-out'
    dst.drawImage(mask, 0, 0)
  }
  for (const back of ['maneL', 'maneR', 'sleeveL', 'sleeveR', 'dress']) {
    behind(back, 'book', 6)
    behind(back, 'restArm', 6)
    behind(back, 'head', 8)
  }
  behind('book', 'restArm', 3)
  behind('earR', 'flower', 4)
  behind('fringe', 'flower', 3)
  behind('head', 'flower', 4)
  behind('head', 'fringe', 4)
  behind('maneL', 'sleeveL', 12)
  behind('maneR', 'sleeveR', 12)
  behind('maneR', 'flower', 9)
  for (const back of ['sleeveL', 'sleeveR', 'maneL', 'maneR']) behind(back, 'dress', 14)
  const stage = createCanvas(560, 840)
  stage.getContext('2d').drawImage(sky, 0, 0, 560, 840)
  writeFileSync(assets + 'victory-stage.webp', stage.toBuffer('image/webp', 75))
  pack()
}
function pack() {
  if (folder) mkdirSync(folder, { recursive: true })
  const rows = []
  for (const [name, image] of Object.entries(parts)) {
    if (folder) writeFileSync(folder + '/' + name + '.png', image.toBuffer('image/png'))
    if (name === 'sky') continue
    const pixels = image.getContext('2d').getImageData(0, 0, 780, 1170).data
    let x = 780,
      y = 1170,
      r = 0,
      d = 0
    for (let i = 3; i < pixels.length; i += 4)
      if (pixels[i]) {
        const u = (i >> 2) % 780,
          v = Math.floor((i >> 2) / 780)
        x = Math.min(x, u)
        y = Math.min(y, v)
        r = Math.max(r, u)
        d = Math.max(d, v)
      }
    if (r < x) throw Error(name)
    rows.push({ name, image, x, y, w: r - x + 1, h: d - y + 1 })
  }
  const frames = {}
  let u = 2,
    v = 2,
    bottom = 2
  for (const { name, x, y, w, h } of rows.sort((a, b) => b.h - a.h)) {
    if (u + w + 2 > 1024) {
      u = 2
      v = bottom
    }
    frames[name] = [u, v, w, h, x, y]
    u += w + 4
    bottom = Math.max(bottom, v + h + 4)
  }
  const atlas = createCanvas(1024, bottom)
  for (const { name, image, x, y, w, h } of rows) {
    const [u, v] = frames[name]
    atlas.getContext('2d').drawImage(image, x, y, w, h, u, v, w, h)
  }
  writeFileSync(assets + 'victory-parts.webp', atlas.toBuffer('image/webp', 76))
  writeFileSync('leafer/victory-parts.json', JSON.stringify(frames, null, 2) + '\n')
}
build().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
