import { Group, type ShaderMaterial } from 'three'
import {
  Foundry,
  TAU,
  antique,
  brass,
  lapis,
  light,
  sapphire,
  shadow,
  type Position,
} from './foundry'

export const jewelAngles = [2.39, 0.065, 1.03, -0.75, 3.06, Math.PI / 2]
const jewels = [0xfa2a70, 0xffc84c, 0x9c4bff, 0xf03818, 0x29ffaf, 0xff902a]

// All bands have bevelled lips and a recessed inner wall.
function band(f: Foundry, r: number, w: number, h: number, enamel = false, segments = 96) {
  const a = r - w / 2,
    b = r + w / 2,
    d = h / 2,
    k = Math.min(w * 0.22, 0.012)
  f.lathe(
    [
      [b - k, -d, light],
      [b, -d + k, brass],
      [b, -d + k * 2, enamel ? lapis : brass],
      [b, d - k * 2, light],
      [b, d - k, brass],
      [b - k, d, light],
      [b - k * 1.6, d, brass],
      [a + k, d, light],
      [a, d - k, antique],
      [a, -d + k, brass],
      [a + k, -d, brass],
      [b - k, -d, brass],
    ],
    segments,
  )
}

function dial(f: Foundry, r: number, w: number, h: number, ticks: number) {
  band(f, r, w, h)
  f.circle(ticks, r - w * 0.13, h / 2 + 0.001, (i) => {
    const len = i % 6 === 0 ? 0.68 : i % 3 === 0 ? 0.44 : 0.22
    f.at((len - 0.37) * w * 0.5, 0, 0, () =>
      f.block(len * w, 0.007, 0.003, i % 6 ? shadow : antique),
    )
  })
  f.circle(
    ticks / 6,
    r + w * 0.15,
    h / 2 + 0.003,
    () => f.star(w * 0.19, 4, shadow),
    (Math.PI * 3) / ticks,
  )
}

function meridian(f: Foundry, mask: number) {
  dial(f, 1, 0.092, 0.087, 180)
  // Six separate sockets follow their own glass, even when solved out of order.
  for (const [i, a] of jewelAngles.entries()) {
    f.at(Math.cos(a), Math.sin(a), 0.047, () => f.socket(0.078, jewels[i], !!(mask & (1 << i))))
  }
}

function equator(f: Foundry) {
  const r = 1.21
  band(f, r, 0.072, 0.154, true, 120)
  // Stars and compass roses inlaid on a cobalt enamel belt.
  f.circle(60, r + 0.0365, 0, (i) => {
    f.at(
      0,
      0,
      0,
      () => f.star(i % 5 === 0 ? 0.051 : i % 2 === 0 ? 0.031 : 0.021, i % 5 === 0 ? 8 : 4),
      0,
      0,
      Math.PI / 2,
    )
  })
  f.circle(120, r, 0.078, (i) => f.block(i % 5 === 0 ? 0.044 : 0.021, 0.008, 0.003, shadow))
  f.circle(
    4,
    r + 0.036,
    0,
    () => {
      f.at(0, 0, 0, () => f.socket(0.059, 0xce3259, true), 0, 0, Math.PI / 2)
    },
    Math.PI / 7,
  )
}

function pedestal(f: Foundry) {
  f.at(
    0,
    -1.457,
    0,
    () =>
      f.lathe([
        [0, -0.015, shadow],
        [0.76, -0.015, antique],
        [0.765, 0.016, light],
        [0.74, 0.043, brass],
        [0.67, 0.053, shadow],
        [0.67, 0.073, light],
        [0.65, 0.092, brass],
        [0.49, 0.109, shadow],
        [0.446, 0.127, light],
        [0.435, 0.144, lapis],
        [0.362, 0.267, light],
        [0.348, 0.276, brass],
        [0.35, 0.288, antique],
        [0.3, 0.298, light],
        [0.258, 0.32, brass],
        [0.254, 0.347, shadow],
        [0.2, 0.354, brass],
        [0.18, 0.388, light],
        [0.18, 0.403, antique],
        [0.145, 0.414, brass],
        [0.145, 0.5, light],
        [0.182, 0.51, brass],
        [0.182, 0.536, light],
        [0.16, 0.547, brass],
        [0.115, 0.56, shadow],
        [0, 0.56, brass],
      ]),
    0,
    -Math.PI / 2,
  )

  // Sloping supporters meet the fixed spindle and the front of the equator.
  for (const side of [-1, 1]) {
    const foot: Position = [side * 0.56, -1.36, 0.21]
    const bearing: Position = side < 0 ? [-0.31, -0.37, 1.15] : [0.35, -0.82, 0.31]
    f.rod(foot, bearing, 0.071, brass, 12)
    f.rod([side * 0.536, -1.34, 0.27], [bearing[0], bearing[1], bearing[2] + 0.08], 0.025, antique)
    f.rod([side * 0.535, -1.33, 0.29], [bearing[0], bearing[1], bearing[2] + 0.1], 0.01, light)
    f.at(bearing[0], bearing[1] + 0.02, bearing[2] + 0.093, () =>
      f.socket(side < 0 ? 0.111 : 0.078, sapphire, true),
    )
    const footMedal: Position = [side * 0.54, -1.205, 0.54]
    f.at(
      ...footMedal,
      () => {
        f.lathe(
          [
            [0.082, -0.142, antique],
            [0.082, 0.008, light],
            [0.074, 0.02, lapis],
            [0, 0.02, lapis],
          ],
          24,
        )
        f.at(0, 0, 0.021, () => f.star(0.069))
      },
      0,
      -0.56,
      0,
    )
    f.rod(
      [side * 0.58, -1.32, 0.38],
      [bearing[0] + side * 0.063, bearing[1] - 0.04, bearing[2]],
      0.013,
      light,
    )
    f.at(
      ...foot,
      () =>
        f.lathe(
          [
            [0.127, -0.005, light],
            [0.127, 0.025, brass],
            [0.104, 0.035, antique],
            [0.098, 0.064, light],
            [0.096, 0.076, brass],
            [0.07, 0.085, brass],
          ],
          20,
        ),
      0,
      -Math.PI / 2,
    )
  }
  f.at(0, -1.25, 0.421, () => {
    f.lathe(
      [
        [0.11, -0.04, antique],
        [0.109, 0.014, light],
        [0.098, 0.028, lapis],
        [0, 0.028, lapis],
      ],
      40,
    )
    f.at(0, 0, 0.03, () => f.star(0.093))
  })
  for (let i = -3; i <= 3; i++) {
    if (!i) continue
    const t = i * 0.405
    f.at(0.409 * Math.sin(t), -1.25, 0.409 * Math.cos(t), () => f.star(0.042, 4), 0, -0.44, t)
  }
}

function gear(f: Foundry, r: number, teeth: number) {
  band(f, r - 0.021, 0.041, 0.045, false, teeth * 2)
  f.circle(teeth, r + 0.004, 0, () => f.block(0.03, 0.023, 0.031, brass))
  f.circle(7, r * 0.49, 0, () => f.block(0.9 * r, 0.022, 0.029, brass))
  f.lathe(
    [
      [0.044, -0.038, antique],
      [0.044, 0.035, light],
      [0.034, 0.045, brass],
      [0, 0.045, brass],
    ],
    16,
  )
  f.at(0, 0, 0.047, () => f.star(0.027, 6, shadow))
}

export function buildMechanism(material: ShaderMaterial, mask: number) {
  const group = new Group()
  function cast(fn: (m: Foundry) => void, parent = group) {
    const f = new Foundry()
    fn(f)
    const object = f.mesh(material)
    parent.add(object)
    return object
  }
  cast(pedestal)
  const meridianRing = cast((f) => meridian(f, mask))
  const inner = cast((f) => {
    dial(f, 0.826, 0.063, 0.071, 132)
    f.circle(2, 0.826, 0.047, () => f.socket(0.06, sapphire, true), Math.PI / 2)
  })
  const tilt = new Group()
  group.add(tilt)
  const belt = cast(equator, tilt)
  const bearings = cast((f) => {
    f.circle(2, 1.235, 0, () => {
      f.at(0, 0, 0, () => f.socket(0.095, sapphire, true), 0, 0, 1.01)
    })
  }, tilt)
  bearings.rotation.z = 0.19

  const cogs = [
    { x: -0.303, y: -0.339, z: 0.99, teeth: 34 },
    { x: 0.063, y: -0.573, z: 0.99, teeth: 19 },
    { x: 0.52, y: -0.15, z: 0.16, teeth: 19 },
    { x: 0.56, y: 0.105, z: 0.16, teeth: 12 },
  ].map(({ x, y, z, teeth }, i) => {
    const cog = cast((f) => gear(f, teeth * 0.008, teeth))
    cog.position.set(x, y, z)
    const phase = i % 2 ? Math.PI / teeth : 0
    const speed = ((i % 2 ? -1 : 1) * 19) / teeth
    return { cog, phase, speed }
  })

  const orbit = new Group()
  group.add(orbit)
  const sun = cast((f) => {
    f.bead(0.079, 0xffc257, 2)
    f.circle(16, 0.091, 0, (i) => f.block(i % 2 ? 0.043 : 0.077, 0.008, 0.009, light))
  }, orbit)
  const moon = cast((f) => f.bead(0.087, 0xc4d2f4, 3), orbit)
  cast((f) => {
    // Fine eccentric rail. It sits behind the stag and joins both satellites.
    const n = 68
    const p = (t: number): Position => [0.84 * Math.cos(t), 0.334 * Math.sin(t), 0]
    for (let i = 0; i < n; i++) f.rod(p((i * TAU) / n), p(((i + 1) * TAU) / n), 0.0055, brass, 5)
  }, orbit)
  orbit.position.set(0, 0.19, -0.145)
  orbit.rotation.z = 0.32
  return { group, meridianRing, inner, tilt, belt, cogs, moon, sun, orbit }
}
