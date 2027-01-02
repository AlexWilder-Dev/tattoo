// The rules and the blocks of ink, made the way a hand makes them: never quite straight, never quite even.
// Each one is a shape the stylesheet uses as a mask, so it takes its colour from there.

const dice = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646

// a wandering line of n + 1 values between -1 and 1: slow drift, plus a little fray
const wander = (roll, n, turns, fray) => {
  const knots = Array.from({ length: turns + 3 }, () => roll() * 2 - 1)
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n * turns, k = Math.floor(t), u = (1 - Math.cos((t - k) * Math.PI)) / 2
    return (knots[k] * (1 - u) + knots[k + 1] * u) * (1 - fray) + (roll() * 2 - 1) * fray
  })
}
const shape = (w, h, points) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><path d="M${points.map(([x, y]) => `${+x.toFixed(1)} ${+y.toFixed(1)}`).join('L')}z"/></svg>`).replace(/%20/g, ' ').replace(/%2C/g, ',').replace(/%3D/g, '=').replace(/%3A/g, ':').replace(/%2F/g, '/')}")`

// a block of ink, pressed: the corners wear first
const block = (seed, w, h, deep, steps) => {
  const roll = dice(seed)
  const side = (n) => wander(roll, n, Math.max(3, Math.round(n / 9)), .22).map((v) => deep * (.5 + v * .5))
  const down = Math.round(steps * h / w), [t, r, b, l] = [side(steps), side(down), side(steps), side(down)]
  return shape(w, h, [
    ...t.map((v, i) => [i / steps * w, v]).slice(1, -1),
    ...r.map((v, i) => [w - v, i / down * h]).slice(1, -1),
    ...b.map((v, i) => [w - i / steps * w, h - v]).slice(1, -1),
    ...l.map((v, i) => [v, h - i / down * h]).slice(1, -1),
  ])
}

// one pull of the pen
const line = (seed, w, h, thick, steps) => {
  const roll = dice(seed)
  const drift = wander(roll, steps, 5, .08), press = wander(roll, steps, 9, .3)
  const mid = drift.map((v) => h / 2 + v * (h / 2 - thick))
  const half = press.map((v, i) => { const e = Math.min(i, steps - i) / steps; return thick / 2 * (1 + v * .5) * Math.min(1, .3 + e * 9) })
  const x = (i) => i / steps * w
  return shape(w, h, [...mid.map((m, i) => [x(i), m - half[i]]), ...mid.map((m, i) => [x(i), m + half[i]]).reverse()])
}

export const hand = () => `:root {
  --block: ${block(29, 300, 64, 2.2, 96)};
  --line-1: ${line(5, 1200, 8, 1.6, 110)};
  --line-2: ${line(61, 1200, 8, 1.6, 110)};
  --line-3: ${line(97, 1200, 8, 1.6, 110)};
  --under: ${line(17, 200, 7, 1.5, 34)};
}
`
