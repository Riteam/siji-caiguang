// One instance per page, even when a mini-program resize replaces the canvas.
export function createIntro() {
  let elapsed = 0
  let active = true
  let scale = 1
  let angle = 0
  return {
    paused: false,
    get rotating() { return active && elapsed >= 900 },
    stop() { active = false },
    advance(dt: number) {
      if (!active || this.paused) return null
      elapsed += dt
      if (elapsed < 900) {
        // Damped spring with zero initial velocity and a 3.5% overshoot.
        const t = elapsed / 1000
        scale = 1 - 0.27 * Math.exp(-8 * t) * (Math.cos(12 * t) + 2 / 3 * Math.sin(12 * t))
      } else {
        scale = 1
        const speed = Math.min(1, (elapsed - 900) / 450)
        angle = (angle + speed * dt * Math.PI / 60000) % (2 * Math.PI)
      }
      return { scale, angle }
    },
  }
}
