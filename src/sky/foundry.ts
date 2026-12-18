import {
  BoxGeometry,
  BufferGeometry,
  Float32BufferAttribute,
  IcosahedronGeometry,
  Matrix4,
  Mesh,
  Quaternion,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  type Material,
} from 'three'

export const TAU = Math.PI * 2
export const brass = 0xe99638,
  light = 0xffde85,
  antique = 0x99480e,
  shadow = 0x50200a
export const lapis = 0x102373,
  sapphire = 0x2283ff
export type Position = [number, number, number]
type Stop = [radius: number, height: number, pigment: number]
const box = new BoxGeometry()
const stone = new IcosahedronGeometry(1, 1)
const ball = new SphereGeometry(1, 24, 16)
const axis = new Vector3(0, 0, 1)

// Bake decorations and modelling transforms into one indexed draw per moving part.
// Coordinates use +Z for the dial face. No geometry is created in the render loop.
export class Foundry {
  private vertex: number[] = []
  private normal: number[] = []
  private paint: number[] = []
  private faces: number[] = []
  private model = new Matrix4()
  private v = new Vector3()
  private n = new Vector3()

  at(x: number, y: number, z: number, fn: () => void, rz = 0, rx = 0, ry = 0) {
    const m = new Matrix4().makeRotationZ(rz)
    if (rx) m.multiply(new Matrix4().makeRotationX(rx))
    if (ry) m.multiply(new Matrix4().makeRotationY(ry))
    this.withFrame(m.setPosition(x, y, z), fn)
  }

  private withFrame(m: Matrix4, fn: () => void) {
    const saved = this.model
    this.model = m.premultiply(saved)
    fn()
    this.model = saved
  }

  circle(count: number, r: number, z: number, fn: (i: number) => void, offset = 0) {
    for (let i = 0; i < count; i++) {
      const a = (i * TAU) / count + offset
      this.at(r * Math.cos(a), r * Math.sin(a), z, () => fn(i), a)
    }
  }

  private point(color: number, type = 0) {
    this.v.applyMatrix4(this.model)
    this.n.transformDirection(this.model)
    this.vertex.push(this.v.x, this.v.y, this.v.z)
    this.normal.push(this.n.x, this.n.y, this.n.z)
    this.paint.push((color >> 16) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255, type)
  }

  // Spin a cross-section, retaining a sharp cut between successive bevels.
  lathe(steps: Stop[], count = 64) {
    for (let i = 0; i < steps.length - 1; i++) {
      const [r, z, color] = steps[i],
        [r2, z2] = steps[i + 1]
      const start = this.vertex.length / 3
      for (let j = 0; j <= count; j++) {
        const a = (j * TAU) / count,
          x = Math.cos(a),
          y = Math.sin(a)
        const k = start + j * 2
        this.n.set(x * (z2 - z), y * (z2 - z), r - r2)
        this.v.set(x * r, y * r, z)
        this.point(color)
        this.n.set(x * (z2 - z), y * (z2 - z), r - r2)
        this.v.set(x * r2, y * r2, z2)
        this.point(color)
        if (j < count) this.faces.push(k, k + 2, k + 1, k + 1, k + 2, k + 3)
      }
    }
  }

  private solid(src: BufferGeometry, sx: number, sy: number, sz: number, color: number, type = 0) {
    const start = this.vertex.length / 3
    const { position, normal } = src.attributes
    for (let j = 0; j < position.count; j++) {
      this.v.set(position.getX(j) * sx, position.getY(j) * sy, position.getZ(j) * sz)
      this.n.set(normal.getX(j) / sx, normal.getY(j) / sy, normal.getZ(j) / sz)
      this.point(color, type)
      if (!src.index) this.faces.push(start + j)
    }
    if (src.index)
      for (let j = 0; j < src.index.count; j++) this.faces.push(start + src.index.getX(j))
  }
  block(x: number, y: number, z: number, color: number) {
    this.solid(box, x, y, z, color)
  }

  bead(r: number, color: number, type = 1) {
    this.solid(ball, r, r, r, color, type)
  }

  // A faceted cut on a milled bezel. The pigment channel separates luminous
  // stones from dark, empty sockets and the mechanism's permanent bearings.
  socket(r: number, color: number, lit: boolean) {
    this.lathe(
      [
        [r, -r * 0.22, antique],
        [r, r * 0.26, light],
        [r * 0.89, r * 0.37, brass],
        [r * 0.78, r * 0.38, shadow],
        [r * 0.72, r * 0.24, shadow],
        [0, r * 0.24, shadow],
      ],
      20,
    )
    this.at(0, 0, r * 0.27, () =>
      this.solid(stone, r * 0.76, r * 0.76, r * 0.58, lit ? color : 0x131627, lit ? 1 : 0),
    )
  }

  rod(a: Position, b: Position, r: number, color: number, edges = 8) {
    const d = new Vector3(...b).sub(new Vector3(...a))
    const len = d.length()
    const m = new Matrix4().makeRotationFromQuaternion(
      new Quaternion().setFromUnitVectors(axis, d.normalize()),
    )
    this.withFrame(m.setPosition(...a), () =>
      this.lathe(
        [
          [r, 0, color],
          [r, len, color],
        ],
        edges,
      ),
    )
  }

  star(radius: number, points = 8, color = light) {
    const start = this.vertex.length / 3
    for (let i = 0; i < points * 2; i++) {
      const a = (i * Math.PI) / points
      const r = radius * (i % 2 ? 0.22 : i % 4 ? 0.62 : 1)
      this.v.set(Math.cos(a) * r, Math.sin(a) * r, 0)
      this.n.set(0, 0, 1)
      this.point(color)
      if (i > 0) this.faces.push(start + points * 2, start + i - 1, start + i)
    }
    this.v.set(0, 0, radius * 0.12)
    this.n.set(0, 0, 1)
    this.point(light)
    this.faces.push(start + points * 2, start + points * 2 - 1, start)
  }

  mesh(material: Material) {
    const geo = new BufferGeometry()
    geo.setAttribute('position', new Float32BufferAttribute(this.vertex, 3))
    geo.setAttribute('normal', new Float32BufferAttribute(this.normal, 3))
    geo.setAttribute('pigment', new Float32BufferAttribute(this.paint, 4))
    geo.setIndex(this.faces)
    return new Mesh(geo, material)
  }
}

// A compact analytic lighting rig. Wide window reflections, dark horizontal
// bands and a hot key light give brass its changing aspect as the dials turn.
// Colours here are authored directly in the display colour space.
export function makeMetal() {
  return new ShaderMaterial({
    uniforms: { energy: { value: 1 } },
    vertexShader: `
      attribute vec4 pigment;
      varying vec4 finish;
      varying vec3 surface;
      varying vec3 positionVS;
      varying vec3 local;
      void main(){
        finish = pigment;
        surface = normalMatrix * normal;
        local = position;
        vec4 p = modelViewMatrix * vec4(position,1.);
        positionVS = p.xyz;
        gl_Position = projectionMatrix * p;
      }
    `,
    fragmentShader: `
      varying vec4 finish;
      varying vec3 surface;
      varying vec3 positionVS;
      varying vec3 local;
      uniform float energy;
      void main(){
        vec3 n = normalize(surface);
        vec3 v = normalize(vec3(-positionVS.xy,4.5));
        vec3 r = reflect(-v,n);
        float window = dot(r,vec3(-.35,.64,.68));
        float rim = pow(1.-clamp(dot(n,v),0.,1.),3.);
        float stripe = r.y + .24 * r.x + .07 * positionVS.x;
        float key = smoothstep(.86,.997,window);
        float streak = 1.-smoothstep(.015,.23,abs(stripe-.32));
        float band = 1.-smoothstep(.01,.13,abs(stripe+.42));
        float shine = key + streak + .48 * band;
        float warmth = dot(n,vec3(-.38,.56,.72)) * .42 + .52;
        float bounce = sin(8.*stripe + 4.8*positionVS.x - 2.*positionVS.y);
        float gloss = pow(max(0.,bounce),12.);
        float gold = smoothstep(.5,.75,finish.r);
        float streaks = (gloss*.32 + .14*bounce) * gold;
        vec3 spec = vec3(1.,.94,.73) * (key*.5 + streak*.16 + band*.1)
                  + vec3(.42,.62,.97) * smoothstep(.72,.99,r.x) * .55;
        vec3 col = finish.rgb * (warmth + rim*.34 + shine*.73 + streaks)
                 + spec * (.56+.44*gold) + vec3(.04,.16,.27) * gloss * gold;
        if(finish.a>.5) {
          if(finish.a>2.5) {
            // Marble-like craters on the orbiting moon.
            vec3 d = normalize(local);
            float m = sin(d.x*9.+3.*sin(d.z*7.))*sin(d.y*12.+sin(21.*d.x));
            col = finish.rgb * (.62+.22*m+.50*dot(n,vec3(.81,.48,.32)))+rim*.25;
          } else if(finish.a>1.5) {
            col = mix(vec3(1.,.49,.015),vec3(1.,.99,.8),n.z*n.z);
          } else {
            col = finish.rgb*(.29+.74*shine+1.08*rim+1.05*max(-n.y,0.))
                 + vec3(1.,.98,.96)*smoothstep(.88,.99,window);
          }
        }
        gl_FragColor = vec4(col*energy,1.);
      }
    `,
  })
}
