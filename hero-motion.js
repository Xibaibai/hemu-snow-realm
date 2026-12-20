// The run clip's contact phase travels toward +Z in reverse time.
// Match the contact travel to the character's speed (forward is -Z).
export function advanceRunPhase(phase, speed, dt) {
  return (phase + dt * Math.min(Math.max(speed, 0), 9) * .32) % 1
}

export function runClipTime(phase, duration) {
  return (1 - phase) * duration % duration
}
