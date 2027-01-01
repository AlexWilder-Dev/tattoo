// The edges and lines on the page, made the way a hand makes them: never quite straight, never quite even.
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

// a torn sheet
const sheet = (seed, w, h, deep, steps) => {
  const roll = dice(seed)
  const side = (n) => {
    const slow = wander(roll, n, Math.max(2, Math.round(n / 22)), 0), fast = wander(roll, n, Math.round(n / 3), .2)
    return slow.map((v, i) => deep * (1 + v * .6 + fast[i] * .4) / 2)
  }
  const across = Math.round(steps * w / Math.max(w, h)), down = Math.round(steps * h / Math.max(w, h))
  const [t, r, b, l] = [side(across), side(down), side(across), side(down)]
  return shape(w, h, [
    ...t.map((v, i) => [i / across * w, v]).slice(1, -1),
    ...r.map((v, i) => [w - v, i / down * h]).slice(1, -1),
    ...b.map((v, i) => [w - i / across * w, h - v]).slice(1, -1),
    ...l.map((v, i) => [v, h - i / down * h]).slice(1, -1),
  ])
}

// one pull of the pen
const line = (seed, w, h, thick, steps, taper = 0) => {
  const roll = dice(seed)
  const drift = wander(roll, steps, 5, .08), press = wander(roll, steps, 9, .3)
  const mid = drift.map((v) => h / 2 + v * (h / 2 - thick))
  const half = press.map((v, i) => { const e = Math.min(i, steps - i) / steps; return thick / 2 * (1 + v * .45) * (taper ? Math.min(1, .25 + e / taper) : 1) })
  const x = (i) => i / steps * w
  return shape(w, h, [...mid.map((m, i) => [x(i), m - half[i]]), ...mid.map((m, i) => [x(i), m + half[i]]).reverse()])
}

// the edge of a painted area, bristles and all
const brush = (seed, w, h, steps) => {
  const roll = dice(seed)
  const big = wander(roll, steps, 9, .1), hair = wander(roll, steps, Math.round(steps / 3), .5)
  return shape(w, h, [[0, h], ...big.map((v, i) => [i / steps * w, h * (.42 + v * .24 + hair[i] * .13)]), [w, h]])
}

export const hand = () => `:root {
  --torn-1: ${sheet(11, 1000, 1000, 9, 170)};
  --torn-2: ${sheet(47, 1000, 1000, 9, 170)};
  --torn-3: ${sheet(83, 1000, 1000, 9, 170)};
  --block: ${sheet(29, 300, 64, 3, 120)};
  --line-1: ${line(5, 1200, 9, 2, 110)};
  --line-2: ${line(61, 1200, 9, 2, 110)};
  --line-3: ${line(97, 1200, 9, 2, 110)};
  --under: ${line(17, 200, 8, 1.9, 34, .2)};
  --brush-1: ${brush(7, 1600, 60, 260)};
  --brush-2: ${brush(71, 1600, 60, 260)};
}
`
