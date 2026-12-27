// styles.css coverShake / successShake. Each 10% interval restarts the CSS easing.
const sequence = [0, 1, 2, 3, 4, 3, 4, 3, 2, 1, 0]
const panel = [0, -1.5, 3, -4, 4]
const gridX = [0, -1.33, 2, -2.33, 2.33]
const gridY = [0, 0.67, -1, 1, -0.67]
const angle = [0, -0.067, 0.08, -0.093, 0.093]

function cubic(t: number, a: number, b: number) {
  return 3 * (1 - t) * t * ((1 - t) * a + t * b) + t ** 3
}

function sample(ms: number, duration: number, values: number[]) {
  if (ms <= 0 || ms >= duration) return 0
  const phase = (ms * 10) / duration
  const i = Math.floor(phase)
  const x = phase - i
  const from = values[sequence[i]]
  if (!x) return from
  // Solve x before sampling y in cubic-bezier(.36,.07,.19,.97).
  let lo = 0, hi = 1
  for (let n = 0; n < 14; n++) {
    const t = (lo + hi) / 2
    if (cubic(t, 0.36, 0.19) < x) lo = t
    else hi = t
  }
  return from + (values[sequence[i + 1]] - from) * cubic((lo + hi) / 2, 0.07, 0.97)
}

export function shake(coverAge: number, successAge: number, combo: number) {
  return {
    panel: combo >= 3 ? sample(successAge, 420, panel) : 0,
    x: sample(coverAge, 440, gridX),
    y: sample(coverAge, 440, gridY),
    degrees: sample(coverAge, 440, angle),
  }
}
