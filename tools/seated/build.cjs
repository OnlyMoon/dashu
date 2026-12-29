// Offline export: NODE_PATH=<directory containing @napi-rs/canvas> node tools/seated/build.cjs <PNG folder>
// Traces and pivots are in half-resolution (512 x 768) coordinates.
const { createCanvas, loadImage, Path2D } = require('@napi-rs/canvas')
const fs = require('node:fs')
const rigs = {
  dragon: {
    face: [274, 256, 285],
    eyes: [
      [244, 281, 264, 275, 9, 5],
      [278, 268, 309, 259, 9, 5],
    ],
    cuts: [
      ['lock', 137, 431, 'M0 497 Q58 478 102 481 L167 451 Q141 511 66 532 L0 576Z'],
      ['ribbon', 396, 521, 'M512 538 Q419 538 378 501 Q380 531 431 553 Q483 592 512 571Z'],
      ['hem', 265, 652, 'M130 768 Q154 702 246 635 Q313 690 436 704 L484 768Z'],
      ['gem', 149, 325, 'M135 325 A14 14 0 1 1 163 325 A14 14 0 1 1 135 325Z'],
      [
        'hand',
        176,
        385,
        'M88 308 L117 312 L127 295 L169 298 L183 312 L181 350 Q187 359 183 365 L189 385 L165 391 Q164 370 145 369 L128 366 L101 357 Z',
      ],
      ['jade', 209, 229, 'M202 228 L215 228 L214 270 L202 270Z'],
      ['pendant', 329, 303, 'M319 302 L331 292 L339 306 L334 340 L324 339Z'],
      ['curl', 243, 308, 'M243 308 Q231 329 216 332 Q195 335 201 360 Q187 335 215 330 Q233 323 243 308Z'],
      [
        'accent',
        203,
        269,
        'M198 232 Q156 230 146 260 Q111 246 91 275 L94 310 L118 312 L123 291 Q122 272 148 288 Q167 313 201 297 L206 287Z',
      ],
      ['sleeve', 182, 497, 'M167 453 L181 509 Q194 504 206 462 Q219 532 115 543 Q158 517 167 453Z'],
      ['tassel', 357, 282, 'M350 285 L361 284 L371 324 Q361 330 351 325Z'],
      ['left', 152, 421, 'M0 339 L103 345 L163 382 L170 428 Q137 483 0 493Z'],
      ['right', 425, 421, 'M512 301 L465 306 L392 335 L440 407 Q389 434 411 476 L512 524Z'],
    ],
  },
  rabbit: {
    face: [283, 253, 286],
    eyes: [
      [241, 291, 272, 281, 11, 6],
      [289, 272, 324, 263, 11, 6],
    ],
    cuts: [
      ['lock', 150, 469, 'M0 439 Q69 450 143 421 Q102 469 172 472 Q39 521 0 578Z'],
      ['ribbon', 408, 515, 'M512 469 Q469 482 442 437 Q426 468 469 496 L512 548Z'],
      ['hem', 150, 654, 'M0 629 L102 614 Q115 662 225 632 Q189 720 128 768 H0Z'],
      ['bead', 391, 378, 'M384 377 L397 377 L399 408 L384 408Z'],
      ['ear', 306, 186, 'M261 37 H357 L341 147 Q326 162 317 188 L300 181 L284 186 Q270 155 261 37Z'],
      ['leftEar', 227, 200, 'M63 125 L207 130 L239 198 L220 205 Q198 185 152 196 Q129 261 65 254Z'],
      ['pendant', 341, 314, 'M338 314 L345 314 L349 350 L331 352Z'],
      [
        'curl',
        227,
        340,
        'M224 341 Q215 365 160 353 Q104 342 105 394 Q84 369 112 357 Q131 343 186 355 Q213 359 224 341Z',
      ],
      ['accent', 187, 276, 'M183 275 L191 276 L183 309 L185 354 L158 344 L173 309Z'],
      ['sleeve', 280, 456, 'M269 457 Q307 436 317 456 L338 510 Q298 490 249 545Z'],
      ['tassel', 410, 221, 'M401 224 L421 222 L432 304 L394 304Z'],
      ['left', 133, 404, 'M0 312 L139 315 L178 342 L200 374 Q133 385 170 428 Q100 447 0 455Z'],
      ['right', 431, 400, 'M512 323 L400 358 L416 412 Q465 423 458 491 L512 520Z'],
    ],
  },
  fox: {
    face: [264, 270, 292],
    eyes: [
      [222, 306, 252, 297, 9, 5],
      [271, 290, 307, 275, 8, 5],
    ],
    cuts: [
      ['lock', 130, 514, 'M0 536 Q26 507 98 478 Q78 553 23 571 Q4 610 141 546 Q110 600 47 627 L0 677Z'],
      ['ribbon', 395, 504, 'M512 488 Q461 465 391 478 L416 495 Q466 499 498 548 L512 596Z'],
      ['hem', 180, 643, 'M0 675 Q108 597 152 625 Q98 684 236 646 L174 768 H0Z'],
      ['ear', 309, 214, 'M268 212 L300 121 L352 137 L352 193 Q339 204 332 218 Q293 217 268 212Z'],
      ['tailTip', 117, 293, 'M13 207 L130 208 L156 278 Q128 291 120 310 Q74 303 34 321 Q72 285 13 207Z'],
      ['leftEar', 187, 256, 'M177 292 Q123 240 137 165 L159 151 L224 206 Q216 244 177 292Z'],
      ['pendant', 325, 308, 'M323 309 L328 309 L333 335 L326 359 L317 338Z'],
      ['curl', 206, 304, 'M205 298 Q198 321 154 343 Q136 354 154 368 Q130 365 149 345 Q195 313 205 298Z'],
      ['accent', 383, 269, 'M379 269 Q401 308 427 332 L399 358 Q402 325 379 269Z'],
      ['sleeve', 187, 431, 'M165 425 Q182 414 202 415 Q231 466 175 531 L91 567 Q126 538 172 475Z'],
      ['tassel', 369, 301, 'M357 302 L376 300 Q377 343 391 373 Q373 380 362 372 Q370 348 357 302Z'],
      [
        'left',
        163,
        411,
        'M0 160 L137 160 Q135 246 172 288 Q156 306 145 330 Q62 342 158 361 Q183 351 175 365 Q161 387 174 421 Q131 408 103 453 Q54 469 26 507 L0 518Z',
      ],
      [
        'right',
        401,
        424,
        'M512 200 L427 212 L421 335 Q410 360 391 352 L407 391 Q394 414 401 431 Q442 426 490 488 L512 502Z',
      ],
    ],
  },
  deer: {
    face: [245, 261, 293],
    eyes: [
      [208, 301, 231, 292, 11, 6],
      [248, 281, 280, 271, 9, 6],
    ],
    cuts: [
      ['lock', 130, 514, 'M0 622 Q52 529 122 541 Q156 546 128 591 Q78 604 0 671Z'],
      ['ribbon', 395, 504, 'M512 484 Q439 462 370 535 Q433 503 466 533 Q440 575 359 566 Q385 619 512 600Z'],
      ['hem', 300, 643, 'M512 606 Q434 600 343 611 Q377 643 278 696 L285 768 H512Z'],
      ['ear', 342, 247, 'M333 219 Q349 226 402 190 L410 241 Q386 269 351 260Z'],
      ['sprig', 173, 364, 'M170 342 Q189 311 225 334 L239 354 L220 388 L187 378 L175 367Z'],
      ['leftEar', 174, 273, 'M173 251 Q162 269 93 259 L99 297 Q143 311 165 292Z'],
      ['pendant', 229, 424, 'M226 425 L232 425 L237 442 L229 454 L223 446Z'],
      ['curl', 357, 344, 'M354 342 Q452 364 412 405 Q398 420 366 402 Q424 412 402 377 Q396 364 354 342Z'],
      [
        'accent',
        150,
        352,
        'M151 360 Q116 330 102 359 Q100 338 136 322 Q113 305 156 304 Q172 303 180 333 L160 359Z',
      ],
      ['sleeve', 275, 455, 'M255 463 Q297 458 322 439 Q323 508 381 563 Q332 531 297 524Z'],
      ['tassel', 330, 279, 'M324 279 L335 279 L340 326 Q331 333 320 326Z'],
      [
        'left',
        115,
        484,
        'M0 298 L101 321 L98 364 Q42 400 121 397 L137 445 Q146 458 127 488 Q107 520 130 553 L106 597 L0 631Z',
      ],
      [
        'right',
        363,
        461,
        'M512 265 L354 287 Q391 334 381 358 Q380 399 401 436 Q425 469 389 486 Q404 517 373 545 Q455 603 512 579Z',
      ],
    ],
  },
  phoenix: {
    face: [296, 255, 282],
    eyes: [
      [263, 288, 286, 281, 9, 5],
      [299, 272, 329, 262, 8, 5],
    ],
    cuts: [
      ['lock', 130, 514, 'M0 523 Q74 501 135 453 Q139 496 92 510 Q19 536 0 588Z'],
      ['ribbon', 395, 504, 'M512 491 Q488 488 424 465 Q441 537 418 566 Q478 571 512 549Z'],
      ['hem', 180, 643, 'M0 684 Q123 647 197 581 Q151 662 217 697 L226 768 H0Z'],
      ['plume', 182, 293, 'M181 297 Q179 281 161 282 L110 266 L100 209 L188 214 Q215 250 203 290 L186 300Z'],
      [
        'hand',
        157,
        363,
        'M120 305 L137 277 L170 280 L190 293 L189 314 L174 319 L170 360 Q155 369 146 359 L144 342 L124 323Z',
      ],
      ['crown', 378, 215, 'M365 205 L405 139 L469 158 L445 230 L387 218Z'],
      ['pendant', 220, 244, 'M215 246 L226 245 L226 295 L219 304 L213 295Z'],
      ['curl', 222, 348, 'M235 346 Q178 326 176 390 Q159 361 190 341 Q202 333 235 346Z'],
      [
        'accent',
        294,
        391,
        'M294 391 Q247 394 208 418 Q232 416 245 409 Q221 437 199 431 Q208 450 249 434 Q280 420 294 391Z',
      ],
      ['sleeve', 180, 437, 'M165 472 Q186 469 190 423 L216 432 Q179 507 124 516Z'],
      ['tassel', 385, 251, 'M378 253 L391 251 Q394 281 408 299 L385 306 Q378 281 378 253Z'],
      ['left', 138, 440, 'M0 300 L111 308 L133 349 L150 413 L163 461 L134 517 Q67 522 0 582Z'],
      [
        'right',
        413,
        446,
        'M512 260 L438 276 Q455 364 422 375 Q453 389 457 439 L431 462 L406 460 Q420 487 401 514 Q441 554 512 546Z',
      ],
    ],
  },
}
const W = 1024,
  H = 1536
const canvas = () => createCanvas(W, H)
// Keep the source clean until all cutouts are extracted. Padding one cut
// at a time would bake stretched edge pixels into neighbouring pieces.
function detach(source, mask, path) {
  const part = canvas(),
    p = part.getContext('2d')
  const shape = new Path2D(path)
  p.scale(2, 2)
  p.clip(shape)
  p.drawImage(source, 0, 0, 512, 768)
  mask.fill(shape)
  const src = source.getContext('2d')
  src.save()
  src.scale(2, 2)
  src.globalCompositeOperation = 'destination-out'
  src.fill(shape)
  src.restore()
  return part
}

function backing(base, mask) {
  const b = base.getContext('2d')
  const a = mask.getImageData(0, 0, W, H).data
  // Soften the paint underneath intersecting pieces. Erode the silhouette
  // before filling, so free tips have clear space to move against the sky.
  const blur = canvas().getContext('2d')
  blur.filter = 'blur(9px)'
  blur.drawImage(base, 0, 0)
  const im = b.getImageData(0, 0, W, H)
  const paint = blur.getImageData(0, 0, W, H).data
  for (let i = 0; i < paint.length; i += 4) {
    if (!a[i + 3]) continue
    const t = a[i + 3] / 255
    const cover = Math.max(0, Math.min(1, (paint[i + 3] - 132) / 99))
    for (let j = i; j < i + 3; j++) im.data[j] += (paint[j] - im.data[j]) * t
    im.data[i + 3] *= 1 - t * (1 - cover)
  }
  b.putImageData(im, 0, 0)
}
// Make a closed-lid replacement patch following the eye line and sampling
// adjacent skin. Each eye follows its own canthus line.
function lids(base, eyes) {
  const patch = canvas(),
    c = patch.getContext('2d')
  const src = base.getContext('2d').getImageData(0, 0, W, H).data
  const im = c.createImageData(W, H)
  for (const [x0, y0, x1, y1, r, d] of eyes) {
    for (let x = x0 * 2; x < x1 * 2; x++) {
      const t = (x / 2 - x0) / (x1 - x0),
        arc = 4 * t * (1 - t),
        y = 2 * (y0 + (y1 - y0) * t)
      const top = Math.round(y - 2 * r * arc - 7),
        bottom = Math.round(y + 2 * d * arc + 4)
      // Avoid smearing highlights and eyelashes into the lid.
      const tone = [0, 0, 0]
      let count = 0
      for (let j = bottom + 1; j <= bottom + 8; j++)
        for (let k = x - 10; k <= x + 10; k++) {
          const index = 4 * (j * W + k)
          if (src[index] < 190 || src[index + 1] < 100) continue
          for (let a = 0; a < 3; a++) tone[a] += src[index + a]
          count++
        }
      const lash = y + arc * d
      for (let j = top; j <= bottom; j++) {
        const i = 4 * (j * W + x),
          u = (j - top) / (bottom - top)
        const weight = Math.min(1, arc * 3, (j - top) / 3, (bottom - j) / 3)
        const ink = Math.max(0, Math.min(1, 1.9 + arc * 2.0 - Math.abs(j - lash)))
        for (let k = 0; k < 3; k++) {
          const skin = (count ? tone[k] / count : [242, 167, 164][k]) * (0.86 + 0.17 * u)
          im.data[i + k] = skin * (1 - ink) + [65, 19, 36][k] * ink
        }
        im.data[i + 3] = 255 * weight
      }
    }
  }
  c.putImageData(im, 0, 0)
  return patch
}
function pack(parts, name) {
  const frames = {}
  const trimmed = parts
    .map(([id, ax, ay, layer]) => {
      const data = layer.getContext('2d').getImageData(0, 0, W, H).data
      let x = W,
        y = H,
        x2 = 0,
        y2 = 0
      for (let i = 3; i < data.length; i += 4)
        if (data[i]) {
          const a = (i >> 2) % W,
            b = Math.floor((i >> 2) / W)
          x = Math.min(x, a)
          y = Math.min(y, b)
          x2 = Math.max(x2, a)
          y2 = Math.max(y2, b)
        }
      const w = x2 - x + 1,
        h = y2 - y + 1
      return { id, ax, ay, layer, x, y, w, h, dw: Math.ceil(0.75 * w), dh: Math.ceil(0.75 * h) }
    })
    .sort((a, b) => b.dh - a.dh)
  let u = 2,
    v = 2,
    row = 0
  const atlas = createCanvas(1024, 2400),
    ctx = atlas.getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  for (const { id, ax, ay, layer, x, y, w, h, dw, dh } of trimmed) {
    if (u + dw + 2 > 1024) {
      u = 2
      v += row + 4
      row = 0
    }
    ctx.drawImage(layer, x, y, w, h, u, v, dw, dh)
    frames[id] = [u, v, dw, dh, x / 2, y / 2, w / 2, h / 2, ax, ay]
    row = Math.max(row, dh)
    u += dw + 4
  }
  if (v + row + 2 > 2048) throw Error(name + ' atlas overflow')
  const out = createCanvas(1024, v + row + 2)
  out.getContext('2d').drawImage(atlas, 0, 0)
  fs.writeFileSync('assets/moon/' + name + '-parts.webp', out.toBuffer('image/webp', 93))
  return frames
}
async function build() {
  const atlas = createCanvas(1536, 256),
    ctx = atlas.getContext('2d'),
    frames = {}
  function avatar(img, i, x, y, size) {
    ctx.drawImage(img, x - size / 2, y - size / 2, size, size, i * 256, 0, 256, 256)
  }
  const cat = await loadImage('assets/court/ascension.webp')
  avatar(cat, 0, 425, 519, 390)
  let i = 1
  for (const name of ['fox', 'phoenix', 'deer', 'dragon', 'rabbit']) {
    const rig = rigs[name],
      base = canvas()
    const img = await loadImage(process.argv[2] + '/' + name + '.png')
    if (img.width !== W || img.height !== H) throw Error(name + ' needs 1024x1536')
    base.getContext('2d').drawImage(img, 0, 0)
    avatar(img, i++, ...rig.face.map((v) => v * 2))
    const parts = [
      ['body', 256, 650, base],
      ['eyes', 0, 0, lids(base, rig.eyes)],
    ]
    const source = canvas(),
      mask = canvas().getContext('2d')
    source.getContext('2d').drawImage(img, 0, 0)
    mask.scale(2, 2)
    for (const [id, x, y, path] of [...rig.cuts.slice(3), ...rig.cuts.slice(0, 3)])
      parts.push([id, x, y, detach(source, mask, path)])
    backing(base, mask)
    // These tips swing into empty sky. Remove the blurred underpainting
    // there while keeping the hidden pixels at the attachment points.
    const clear = {
      dragon: 'M85 294 H190 V354 L134 363 L99 352Z',
      phoenix:
        'M98 208 H208 V329 L172 337 L170 356 L148 356 L140 336 L114 310Z M390 190 L410 142 L464 150 L451 219 L418 225Z',
      rabbit: 'M250 36 H358 V153 L323 167 H275Z M66 131 H172 L186 190 L149 213 L128 255 H68Z',
      fox: 'M16 205 H133 L141 265 L85 277 L20 265Z M260 109 H356 V184 L292 189Z',
      deer: 'M97 299 L161 298 L153 327 L102 340Z',
    }
    const ctx = base.getContext('2d')
    ctx.save()
    ctx.scale(2, 2)
    ctx.globalCompositeOperation = 'destination-out'
    ctx.fill(new Path2D(clear[name]))
    ctx.restore()
    frames[name] = pack(parts, name)
  }
  fs.writeFileSync('assets/moon/avatars.webp', atlas.toBuffer('image/webp', 94))
  fs.writeFileSync('leafer/seated.json', JSON.stringify(frames, null, 2) + '\n')
}
build()
