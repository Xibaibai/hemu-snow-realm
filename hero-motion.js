// The run clip's contact phase travels toward +Z in reverse time.
// Match the contact travel to the character's speed (forward is -Z).
export function advanceRunPhase(phase, speed, dt) {
  return (phase + dt * Math.min(Math.max(speed, 0), 9) * .32) % 1
}

export function runClipTime(phase, duration) {
  return (1 - phase) * duration % duration
}

export function createFootLock() {
  return { x: 0, z: 0, weight: 0, planted: false, blocked: false }
}

export function clearFootLock(lock) {
  lock.x = lock.z = 0
  lock.weight = 0
  lock.planted = false
  lock.blocked = false
}

// target is the authored ankle in world space, already adjusted for slope.
// Release when the foot lifts or the leg would need to reach too far.
export function lockFoot(lock, target, ground, dt, enabled, height) {
  const clearance = target.y - ground
  if (clearance > .23) {
    lock.planted = false
    lock.blocked = false
  }
  if (!enabled) lock.planted = false
  if (enabled && !lock.planted && !lock.blocked && clearance < .165 && lock.weight < .08) {
    lock.x = target.x
    lock.z = target.z
    lock.planted = true
  }
  const dx = lock.x - target.x, dz = lock.z - target.z
  if (lock.planted && Math.hypot(dx, dz) > .36) {
    lock.planted = false
    lock.blocked = true
  }
  const blend = Math.max(0, Math.min(1, (.23 - clearance) / .07))
  const contact = blend * blend * (3 - 2 * blend)
  const goal = lock.planted ? contact : 0
  lock.weight += (goal - lock.weight) * (1 - Math.exp(-Math.max(0, dt) * (goal ? 32 : 25)))
  if (lock.weight < .001) { lock.weight = 0; return }
  const y = height(lock.x, lock.z)
  if (!Number.isFinite(y)) return
  target.x += dx * lock.weight
  target.z += dz * lock.weight
  target.y += (y + .123 - target.y) * lock.weight
}
