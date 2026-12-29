// Logical pixels per millisecond. Integrate the exponential decay over each
// frame so a flick travels the same distance on a 30 or 120 Hz display.
export class Inertia {
  private speed = 0
  private last = 0
  private dragging = false
  private readonly decay = 155

  stop() {
    this.speed = 0
    this.dragging = false
  }

  begin(now: number) {
    this.stop()
    this.dragging = true
    this.last = now
  }

  sample(delta: number, now: number) {
    if (!this.dragging) this.begin(now - 16)
    const dt = Math.max(8, now - this.last)
    const v = Math.max(-2.5, Math.min(2.5, delta / dt))
    const blend = this.speed * v <= 0 || dt > 90 ? 1 : 0.45
    this.speed += (v - this.speed) * blend
    this.last = now
  }

  release(now: number, reduced = false) {
    if (!this.dragging) return
    this.dragging = false
    // Allow for delayed pointer-up delivery on busy frames, then fade a held drag.
    const held = Math.max(0, now - this.last - 60)
    this.speed *= reduced ? 0 : Math.max(0, 1 - held / 110)
    this.last = now
  }

  step(now: number) {
    if (this.dragging || !this.speed || now <= this.last) return 0
    const prior = this.speed
    this.speed *= Math.exp(-(now - this.last) / this.decay)
    this.last = now
    if (Math.abs(this.speed) < 0.015) this.speed = 0
    return (prior - this.speed) * this.decay
  }
}
