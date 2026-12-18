import {
  BufferGeometry,
  Float32BufferAttribute,
  Mesh,
  Points,
  ShaderMaterial,
  Vector3,
  DoubleSide,
} from 'three'
import { jewelAngles, type buildMechanism } from './mechanism'

type XY = [number, number]
// A stag turned towards the right, mapped in the plane of the instrument.
const paths: XY[][] = [
  [
    [-0.082, -0.022],
    [-0.061, 0.114],
    [-0.099, 0.185],
    [-0.174, 0.206],
    [-0.214, 0.253],
    [-0.128, 0.242],
    [-0.061, 0.208],
    [0.018, 0.236],
    [0.068, 0.194],
    [0.14, 0.132],
    [0.134, 0.092],
    [0.074, 0.087],
    [0.016, 0.1],
    [0.103, -0.027],
  ],
  [
    [0.016, 0.1],
    [-0.061, 0.114],
  ],
  [
    [-0.061, 0.208],
    [-0.039, 0.164],
    [0.018, 0.178],
    [0.134, 0.092],
  ],
  [
    [0.018, 0.236],
    [0.09, 0.262],
    [0.148, 0.304],
    [0.128, 0.245],
    [0.068, 0.194],
  ],
  [
    [-0.087, 0.228],
    [-0.152, 0.313],
    [-0.255, 0.344],
    [-0.312, 0.401],
    [-0.333, 0.511],
    [-0.282, 0.596],
  ],
  [
    [-0.255, 0.344],
    [-0.25, 0.466],
    [-0.17, 0.539],
  ],
  [
    [-0.25, 0.466],
    [-0.27, 0.528],
  ],
  [
    [-0.312, 0.401],
    [-0.402, 0.432],
    [-0.454, 0.507],
  ],
  [
    [-0.152, 0.313],
    [-0.164, 0.413],
    [-0.128, 0.468],
  ],
  [
    [-0.087, 0.228],
    [-0.07, 0.332],
    [-0.025, 0.384],
  ],
  [
    [0.045, 0.225],
    [0.067, 0.321],
    [0.18, 0.395],
    [0.234, 0.467],
    [0.21, 0.562],
  ],
  [
    [0.18, 0.395],
    [0.288, 0.421],
    [0.328, 0.498],
    [0.319, 0.582],
  ],
  [
    [0.067, 0.321],
    [0.072, 0.425],
    [0.05, 0.475],
  ],
  [
    [0.234, 0.467],
    [0.175, 0.501],
  ],
  [
    [0.288, 0.421],
    [0.392, 0.485],
    [0.41, 0.546],
  ],
]

const vertexHeader = `
  attribute vec3 tint;
  attribute float level;
  uniform float reveal;
  varying vec3 color;
  varying float opacity;
  void star() {
    color = tint;
    opacity = level < 0. ? 1. : smoothstep(max(0.,level-.22),level+.02,reveal);
  }
`

export function createStarlight(works: ReturnType<typeof buildMechanism>) {
  const dots: number[] = [],
    tones: number[] = [],
    sizes: number[] = [],
    levels: number[] = []
  const lines: number[] = [],
    ink: number[] = [],
    sequence: number[] = []
  const warm = [1, 0.8, 0.48],
    ice = [0.45, 0.79, 1]
  function flare(x: number, y: number, z: number, r: number, tint: number[], level = -1) {
    dots.push(x, y, z)
    tones.push(...tint)
    sizes.push(r)
    levels.push(level)
    return sizes.length - 1
  }

  const sun = flare(0, 0, 0, 0.51, [1, 0.56, 0.05])
  const moon = flare(0, 0, 0, 0.245, ice)
  const core = flare(0, 0.024, 0.28, 0.52, ice)
  flare(0.015, 0.175, 0.243, 0.061, [1, 1, 0.99], 0.27)
  const seen = new Set<string>()
  for (const path of paths) {
    path.forEach(([x, y], i) => {
      const key = x + ',' + y
      const threshold = 0.08 + y * 1.44
      if (!seen.has(key)) {
        seen.add(key)
        const bright = i === path.length - 1 || i === 0 || i === 4
        flare(x, y, 0.25, bright ? 0.076 : 0.049, warm, threshold)
      }
      if (!i) return
      const [a, b] = path[i - 1]
      const k = 0.003 / Math.hypot(x - a, y - b)
      const dx = (y - b) * k,
        dy = (a - x) * k
      lines.push(
        a + dx,
        b + dy,
        0.244,
        a - dx,
        b - dy,
        0.244,
        x + dx,
        y + dy,
        0.244,
        x + dx,
        y + dy,
        0.244,
        a - dx,
        b - dy,
        0.244,
        x - dx,
        y - dy,
        0.244,
      )
      ink.push(...warm, ...warm, ...warm, ...warm, ...warm, ...warm)
      const before = 0.08 + b * 1.44
      sequence.push(before, before, threshold, threshold, before, threshold)
    })
  }

  const jewels = jewelAngles.map((angle, i) => {
    const idx = flare(
      0,
      0,
      0,
      0.202,
      [
        [1, 0.36, 0.51],
        [1, 0.8, 0.2],
        [0.75, 0.51, 1],
        [1, 0.48, 0.17],
        [0.27, 1, 0.74],
        [1, 0.62, 0.18],
      ][i],
    )
    return { idx, position: new Vector3(Math.cos(angle), Math.sin(angle), 0.11) }
  })
  const dotsGeometry = new BufferGeometry()
  const coords = new Float32BufferAttribute(dots, 3)
  const discs = new Float32BufferAttribute(sizes, 1)
  dotsGeometry.setAttribute('position', coords)
  dotsGeometry.setAttribute('tint', new Float32BufferAttribute(tones, 3))
  dotsGeometry.setAttribute('level', new Float32BufferAttribute(levels, 1))
  dotsGeometry.setAttribute('size', discs)

  const uniforms = { reveal: { value: 0 }, pixels: { value: 1 }, time: { value: 0 } }
  const glow = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader:
      vertexHeader +
      `
      attribute float size;
      uniform float pixels;
      uniform float time;
      void main(){
        star();
        opacity *= .86+.14*sin(position.x*20.+position.y*39.+time*2.);
        if (size <= 0.) opacity=0.;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_PointSize = size*pixels;
      }
    `,
    fragmentShader: `
      varying vec3 color;
      varying float opacity;
      void main(){
        vec2 p = abs(gl_PointCoord*2.-1.);
        float r = length(p);
        float rays = pow(max(0.,1.-r),1.6) * (exp(-46.*min(p.x,p.y))+.45*exp(-36.*abs(p.x-p.y)));

        float light = exp(-3.6*r) + 1.8*rays;
        float star = 1. - smoothstep(.0,.25,r);
        gl_FragColor=vec4(mix(color,vec3(1.),.83*star),opacity*min(light+star,1.)*(1.-smoothstep(.72,1.,r)));
      }
    `,
  })
  const sparks = new Points(dotsGeometry, glow)
  sparks.frustumCulled = false
  sparks.renderOrder = 2
  const net = new BufferGeometry()
  net.setAttribute('position', new Float32BufferAttribute(lines, 3))
  net.setAttribute('tint', new Float32BufferAttribute(ink, 3))
  net.setAttribute('level', new Float32BufferAttribute(sequence, 1))
  const thread = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    vertexShader:
      vertexHeader +
      `
      void main(){
        star();
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying vec3 color;
      varying float opacity;
      void main(){
        gl_FragColor=vec4(color,opacity*.96);
      }
    `,
  })
  thread.forceSinglePass = true
  const stag = new Mesh(net, thread)
  stag.renderOrder = 1
  works.group.add(sparks, stag)

  const world = new Vector3()
  function point(i: number, p: Vector3) {
    coords.setXYZ(i, p.x, p.y, p.z)
  }
  function update(
    mask: number,
    time: number,
    strength: number,
    reveal: number,
    resolution: number,
  ) {
    uniforms.pixels.value = resolution / 2.7
    uniforms.time.value = time
    uniforms.reveal.value = reveal
    stag.visible = reveal > 0
    works.orbit.updateMatrix()
    works.meridianRing.updateMatrix()
    point(sun, world.copy(works.sun.position).applyMatrix4(works.orbit.matrix))
    point(moon, world.copy(works.moon.position).applyMatrix4(works.orbit.matrix))
    discs.setX(core, strength)
    for (let i = 0; i < jewels.length; i++) {
      const { idx, position } = jewels[i]
      point(idx, world.copy(position).applyMatrix4(works.meridianRing.matrix))
      discs.setX(idx, mask & (1 << i) ? 0.2 + 0.051 * Math.sin(2 * time + i) : 0)
    }
    coords.needsUpdate = true
    discs.needsUpdate = true
  }
  return { update, glow, thread }
}
