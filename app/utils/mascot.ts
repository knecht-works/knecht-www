import {
  Camera,
  DepthTexture,
  GLSL3,
  Matrix4,
  Mesh,
  NearestFilter,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  RawShaderMaterial,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget
} from 'three'
import type { IUniform, Material, Object3D, RenderTargetOptions } from 'three'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const DEG = Math.PI / 180

const rgb = (hex: string) => new Vector3(...[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255))
const PALETTE: Record<string, [string, string]> = {
  green: ['#B7F8A2', '#6BA96D'],
  joint: ['#B46258', '#B46258'],
  screen: ['#FA7A2C', '#FA7A2C'],
  glint: ['#FCC46E', '#FCC46E'],
  black: ['#000000', '#000000']
}
// Parts that sit in permanent shadow: they always take the shade tone of their material.
const OCCLUDED = ['head_lining']
const MAX_RADIUS = 20

// The canvas is larger than the artwork box so a raised arm or a turned head is not clipped.
const BLEED = { top: 0.2, right: 0.45, left: 0.5 }
const ARTWORK_ASPECT = 654 / 1199
const INNER_LINE = 5.5 / 600
const OUTER_LINE = 8 / 600

const REST_POSE: Record<string, [number, number, number]> = {
  mascot: [0, -28, 0],
  head: [0, -17, 0],
  arm_R: [0, 0, -10],
  arm_L: [0, 0, 2],
  hand_R: [0, 20, -10],
  hand_L: [0, 35, 10]
}

type Shared = { uLight: IUniform<Vector3>, uShadowPass: IUniform<number>, uShadowMap: IUniform, uShadowIds: IUniform, uShadowMatrix: IUniform<Matrix4> }

const partMaterial = (lit: string, shade: string, id: number, occluded: boolean, shared: Shared) => new RawShaderMaterial({
  glslVersion: GLSL3,
  uniforms: {
    uLit: { value: rgb(lit) },
    uShade: { value: rgb(shade) },
    uOccluded: { value: occluded ? 1 : 0 },
    uId: { value: id / 255 },
    ...shared
  },
  vertexShader: `
    in vec3 position; in vec3 normal;
    uniform mat4 modelMatrix; uniform mat4 modelViewMatrix; uniform mat4 projectionMatrix;
    out vec3 vNormal; out vec3 vWorld;
    void main() {
      vNormal = mat3(modelMatrix) * normal;
      vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    precision highp float;
    uniform vec3 uLit; uniform vec3 uShade; uniform vec3 uLight; uniform float uOccluded; uniform float uId;
    uniform float uShadowPass; uniform sampler2D uShadowMap; uniform sampler2D uShadowIds; uniform mat4 uShadowMatrix;
    in vec3 vNormal; in vec3 vWorld;
    layout(location = 0) out vec4 oColor;
    layout(location = 1) out vec4 oId;
    void main() {
      if (uShadowPass > 0.5) {
        oColor = vec4(uId, 0.0, 0.0, 1.0);
        return;
      }
      vec3 n = normalize(vNormal);
      float d = dot(n, uLight);
      // A flat face has the same d everywhere, so a hairline band would flip the whole face at
      // once while the head turns. On flat faces the band fades it across a few degrees instead,
      // curved bevels keep a crisp edge.
      float b = mix(0.08, fwidth(d) * 0.75, smoothstep(0.0, 0.02, length(fwidth(n))));
      // A middle tone for light that only grazes a face, so two faces a few degrees apart
      // do not land on opposite ends of the palette.
      float lit = 0.5 * smoothstep(-b, b, d) + 0.5 * smoothstep(0.35 - b, 0.35 + b, d);
      // Pushed out along the normal, further the more the light grazes the face, so the kernel
      // below does not reach into a neighbouring part that sits flush with this one.
      vec4 p = uShadowMatrix * vec4(vWorld + n * (0.03 + 0.12 * (1.0 - clamp(dot(n, uLight), 0.0, 1.0))), 1.0);
      vec3 s = p.xyz * 0.5 + 0.5;
      // A wide kernel, so light leaking through a thin gap between parts does not show as a sliver.
      vec2 texel = 3.0 / vec2(textureSize(uShadowMap, 0));
      float sun = 0.0;
      for (int x = -2; x <= 2; x++) for (int y = -2; y <= 2; y++) {
        vec2 at = s.xy + vec2(x, y) * texel;
        // Every part is convex, so only another part can block its light. Skipping its own
        // depth keeps rounded edges from blotching themselves.
        bool self = abs(texture(uShadowIds, at).r - uId) < 0.002;
        sun += self ? 1.0 : step(s.z - 0.002, texture(uShadowMap, at).r);
      }
      // Cast shadows stop at the middle tone, so a straight shadow edge from the boxy head
      // does not cut a lit face into hard light and dark halves.
      lit = min(lit, mix(0.5, 1.0, smoothstep(0.4, 0.6, sun / 25.0)));
      oColor = vec4(mix(uShade, uLit, lit * (1.0 - uOccluded)), 1.0);
      oId = vec4(uId, 0.0, 0.0, 1.0);
    }`
})

const pass = (uniforms: Record<string, IUniform>, body: string) => new RawShaderMaterial({
  glslVersion: GLSL3,
  depthTest: false,
  depthWrite: false,
  uniforms,
  vertexShader: `in vec3 position; void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  fragmentShader: `
    precision highp float;
    uniform sampler2D uMap; uniform vec2 uTexel;
    out vec4 oColor;
    vec4 at(sampler2D map, float x, float y) { return texture(map, (gl_FragCoord.xy + vec2(x, y)) * uTexel); }
    ${body}`
})

/** `mirrored` turns the rest pose to face right instead of left. */
export async function createMascot(canvas: HTMLCanvasElement, url: string, mirrored = false) {
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url)
  const joints: Record<string, Object3D> = {}
  const ids = new Map<string, number>()
  const shared: Shared = { uLight: { value: new Vector3() }, uShadowPass: { value: 0 }, uShadowMap: { value: null }, uShadowIds: { value: null }, uShadowMatrix: { value: new Matrix4() } }
  gltf.scene.traverse((o) => {
    if (!(o instanceof Mesh)) {
      joints[o.name] = o
      return
    }
    // Meshes named `part__detail` share the part's id, so no line separates them.
    const key = o.name.split('__')[0]!
    if (!ids.has(key)) ids.set(key, ids.size + 1)
    const [lit, shade] = PALETTE[(o.material as Material).name]!
    o.material = partMaterial(lit, shade, ids.get(key)!, OCCLUDED.includes(key), shared)
  })
  for (const [name, [x, y, z]] of Object.entries(REST_POSE)) {
    if (mirrored) {
      const twin = name.replace(/_[LR]$/, side => (side === '_L' ? '_R' : '_L'))
      joints[twin]!.rotation.set(x * DEG, -y * DEG, -z * DEG)
    } else {
      joints[name]!.rotation.set(x * DEG, y * DEG, z * DEG)
    }
  }
  // Yaw first, so pitch and roll stay relative to where the head faces.
  joints.head!.rotation.order = 'YXZ'

  const scene = new Scene()
  scene.add(gltf.scene)

  const DIST = 60
  const EYE = 6.5
  const TARGET = 4.9
  const camera = new PerspectiveCamera(2 * Math.atan(10.05 / 2 / DIST) / DEG, ARTWORK_ASPECT, DIST - 20, DIST + 20)
  camera.position.set(0, EYE, Math.sqrt(DIST * DIST - (EYE - TARGET) ** 2))
  camera.lookAt(0, TARGET, 0)

  canvas.style.left = `${-BLEED.left * 100}%`
  canvas.style.width = `${(1 + BLEED.left + BLEED.right) * 100}%`
  canvas.style.height = `${(1 + BLEED.top) * 100}%`
  // preserveDrawingBuffer lets callers screenshot the canvas (e.g. toDataURL) after render().
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false, preserveDrawingBuffer: true })
  renderer.setClearColor(0x000000, 0)
  const target = (options?: RenderTargetOptions) => new WebGLRenderTarget(1, 1, { minFilter: NearestFilter, magFilter: NearestFilter, ...options })
  const parts = target({ count: 2 })
  const edges = target({ depthBuffer: false })
  const rows = target({ depthBuffer: false })
  const full = target({ depthBuffer: false })
  const targets = [parts, edges, rows, full]
  const supersample = { value: 1 }
  const texel = { value: new Vector2() }
  const inner = { value: 2 }
  const outer = { value: 3 }
  const radius = { value: 4 }

  // r: any part boundary, g: boundary against the background
  const edgePass = pass({ uMap: { value: parts.textures[1] }, uTexel: texel }, `
    void main() {
      float c = at(uMap, 0.0, 0.0).r;
      vec4 n = vec4(at(uMap, 1.0, 0.0).r, at(uMap, -1.0, 0.0).r, at(uMap, 0.0, 1.0).r, at(uMap, 0.0, -1.0).r);
      bvec4 differs = greaterThan(abs(n - c), vec4(0.002));
      bool silhouette = any(differs) && (c < 0.002 || any(lessThan(n, vec4(0.002))));
      oColor = vec4(any(differs) ? 1.0 : 0.0, silhouette ? 1.0 : 0.0, 0.0, 1.0);
    }`)
  const rowPass = pass({ uMap: { value: edges.texture }, uTexel: texel, uRadius: radius }, `
    uniform int uRadius;
    void main() {
      vec2 d = vec2(32.0);
      for (int i = -uRadius; i <= uRadius; i++) {
        vec2 e = at(uMap, float(i), 0.0).rg;
        d = mix(d, min(d, vec2(abs(float(i)))), step(0.5, e));
      }
      oColor = vec4(d / 32.0, 0.0, 1.0);
    }`)
  const composite = pass({ uMap: { value: rows.texture }, uColor: { value: parts.textures[0] }, uTexel: texel, uInner: inner, uOuter: outer, uRadius: radius }, `
    uniform sampler2D uColor; uniform float uInner; uniform float uOuter; uniform int uRadius;
    void main() {
      vec2 d = vec2(64.0);
      for (int j = -uRadius; j <= uRadius; j++) {
        vec2 row = at(uMap, 0.0, float(j)).rg * 32.0;
        d = min(d, sqrt(row * row + float(j * j)));
      }
      float line = max(clamp(uInner + 0.5 - d.r, 0.0, 1.0), clamp(uOuter + 0.5 - d.g, 0.0, 1.0));
      vec4 color = at(uColor, 0.0, 0.0);
      float alpha = max(color.a, line);
      oColor = vec4(color.rgb * color.a * (1.0 - line), alpha);
    }`)
  // Lines come from a binary id mask, so they are only smooth after averaging a denser render.
  const resolve = pass({ uMap: { value: full.texture }, uTexel: texel, uScale: supersample }, `
    uniform int uScale;
    void main() {
      ivec2 base = ivec2(gl_FragCoord.xy) * uScale;
      vec4 sum = vec4(0.0);
      for (int i = 0; i < uScale; i++) for (int j = 0; j < uScale; j++) {
        sum += texelFetch(uMap, base + ivec2(i, j), 0);
      }
      oColor = sum / float(uScale * uScale);
    }`)

  const SHADOW_SIZE = 2048
  // Covers the mascot with raised arms and a turned head, centered on its middle.
  const SHADOW_CENTER = new Vector3(0, 5, 0)
  const SHADOW_RADIUS = 7
  const shadowMap = new WebGLRenderTarget(SHADOW_SIZE, SHADOW_SIZE, {
    minFilter: NearestFilter,
    magFilter: NearestFilter,
    depthTexture: new DepthTexture(SHADOW_SIZE, SHADOW_SIZE)
  })
  const shadowCamera = new OrthographicCamera(-SHADOW_RADIUS, SHADOW_RADIUS, SHADOW_RADIUS, -SHADOW_RADIUS, 0, SHADOW_RADIUS * 4)

  const quad = new Mesh(new PlaneGeometry(2, 2), edgePass)
  quad.frustumCulled = false
  const flatCamera = new Camera()
  const run = (material: RawShaderMaterial, to: WebGLRenderTarget | null) => {
    quad.material = material
    renderer.setRenderTarget(to)
    renderer.render(quad, flatCamera)
  }

  /** `azimuth` degrees from the camera towards screen right, `elevation` degrees above the horizon. */
  const setLight = (azimuth: number, elevation: number) => {
    const direction = shared.uLight.value.setFromSphericalCoords(1, (90 - elevation) * DEG, azimuth * DEG)
    shadowCamera.position.copy(direction).multiplyScalar(SHADOW_RADIUS * 2).add(SHADOW_CENTER)
    // Straight from above, lookAt has no defined roll with the default up vector.
    shadowCamera.up.set(0, elevation > 89 ? 0 : 1, elevation > 89 ? -1 : 0)
    shadowCamera.lookAt(SHADOW_CENTER)
    shadowCamera.updateMatrixWorld()
  }
  setLight(0, 45)

  return {
    joints,
    setLight,
    /** `width` and `height` are the CSS size of the artwork box, without the bleed. */
    setSize(width: number, height: number, dpr = Math.min(window.devicePixelRatio || 1, 2)) {
      const w = Math.round(width * (1 + BLEED.left + BLEED.right))
      const h = Math.round(height * (1 + BLEED.top))
      camera.setViewOffset(width, height, -BLEED.left * width, height - h, w, h)
      renderer.setPixelRatio(dpr)
      renderer.setSize(w, h, false)
      // Fewer samples for a large export, so no target outgrows what every GPU can allocate.
      const scale = Math.max(1, Math.min(dpr >= 2 ? 2 : 3, Math.floor(4096 / (Math.max(w, h) * dpr))))
      supersample.value = scale
      for (const t of targets) t.setSize(w * dpr * scale, h * dpr * scale)
      texel.value.set(1 / (w * dpr * scale), 1 / (h * dpr * scale))
      inner.value = Math.min(MAX_RADIUS - 1, INNER_LINE * width * dpr * scale / 2)
      outer.value = Math.min(MAX_RADIUS - 1, OUTER_LINE * width * dpr * scale / 2)
      radius.value = Math.ceil(outer.value) + 1
    },
    render() {
      // A hidden box has no size, and drawing into empty targets logs a WebGL error.
      if (!parts.width || !parts.height) return
      // Unbound while drawing, a texture cannot be sampled and written in the same pass.
      shared.uShadowMap.value = shared.uShadowIds.value = null
      shared.uShadowPass.value = 1
      renderer.setRenderTarget(shadowMap)
      renderer.render(scene, shadowCamera)
      shared.uShadowPass.value = 0
      shared.uShadowMap.value = shadowMap.depthTexture
      shared.uShadowIds.value = shadowMap.texture
      shared.uShadowMatrix.value.multiplyMatrices(shadowCamera.projectionMatrix, shadowCamera.matrixWorldInverse)
      renderer.setRenderTarget(parts)
      renderer.render(scene, camera)
      run(edgePass, edges)
      run(rowPass, rows)
      run(composite, full)
      run(resolve, null)
    },
    dispose() {
      for (const t of targets) t.dispose()
      shadowMap.dispose()
      renderer.dispose()
    }
  }
}
