import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

/* ────────────────────────────────────────────────────────────
   PARTICLE OCEAN — the endless swirl
   A disc of particles orbiting the center at differential speeds
   (inner faster than outer — perpetual shear), with a wave
   traveling through it in Z: a radial ripple rolling outward from
   the center plus a slower undulation rotating around the circle.
   The disc breathes toward the camera and away. No loop, no reset.
   ──────────────────────────────────────────────────────────── */

export const IS_MOBILE =
  typeof navigator !== "undefined" &&
  (/Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.maxTouchPoints > 1 &&
      Math.min(screen.width, screen.height) < 820));

export const PREFERS_REDUCED =
  typeof window !== "undefined" &&
  !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/* Shared GLSL — the wave. Both the sea AND the wordmark evaluate
   this same function on world coordinates, so the wave that rolls
   through the water visibly continues through the letters. */
export const GLSL_SHARED = /* glsl */ `
  float hash(float n){ return fract(sin(n) * 43758.5453123); }

  float waveZ(vec2 p, float t){
    float r  = length(p);
    float th = atan(p.y, p.x + 1e-4); // guard atan(0,0)
    return sin(r * 1.35 - t * 0.50) * 0.72   // ripple out from the center
         + sin(th * 2.0 + r * 0.40 - t * 0.21) * 0.28; // rotating undulation
  }
`;

const COUNT = IS_MOBILE ? 9000 : 20000;
const BASE_SIZE = IS_MOBILE ? 70 : 55;

const SEA_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uBaseSize;
  uniform float uMotion;
  uniform vec2  uBounds;
  attribute float aR;
  attribute float aTheta;
  attribute float aSeed;
  varying float vAlpha;

  ${GLSL_SHARED}

  void main(){
    float t = uTime;

    // Differential rotation: inner rings orbit faster than outer.
    // Per-particle speed variance keeps the flow organic, never rigid.
    float spin = (0.16 / (0.4 + aR)) * (0.85 + 0.30 * hash(aSeed * 3.1));
    float th = aTheta + spin * t * uMotion;

    // Gentle radial breathing + small organic drift.
    float r = aR + 0.10 * sin(t * 0.09 + aSeed * 6.2831) * uMotion;
    vec2 p = vec2(cos(th), sin(th)) * r;
    p += 0.06 * vec2(sin(t * 0.13 + aSeed * 12.9),
                     cos(t * 0.11 + aSeed * 7.3)) * uMotion;

    // The wave — front and back.
    float w = waveZ(p, t) * uMotion;
    vec3 pos = vec3(p, 1.15 * w); // group sits at z = -2

    // Brightness: soft luminous center, twinkle, crest glow,
    // and a clean fade at the actual screen edges.
    float twinkle = 0.75 + 0.25 * sin(t * 0.8 + aSeed * 40.0);
    float center  = 0.40 + 0.60 * exp(-r / 3.5);
    // Still water behind the name: a soft darker pool so the wordmark
    // reads as a distinct layer above the swirl, not part of it.
    center *= 1.0 - 0.30 * exp(-r * r / 6.0);
    float edge    = 1.0 - smoothstep(0.86, 1.06,
                     max(abs(p.x) / uBounds.x, abs(p.y) / uBounds.y));
    vAlpha = center * edge * twinkle * (1.0 + 0.25 * w);
    vAlpha *= smoothstep(0.0, 1.2, t); // sea fades in over the first second

    float sz = (0.55 + 0.90 * hash(aSeed * 17.3)) * (1.0 + 0.15 * w);

    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = uBaseSize * uPixelRatio * sz / max(-mv.z, 0.1);
    if (vAlpha < 0.004) gl_PointSize = 0.0;
    gl_Position = projectionMatrix * mv;
  }
`;

const SEA_FRAG = /* glsl */ `
  varying float vAlpha;
  void main(){
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    gl_FragColor = vec4(vec3(1.0), pow(1.0 - d * 2.0, 3.0) * vAlpha);
  }
`;

function buildSeaAttributes(count) {
  const position = new Float32Array(count * 3);
  const aR = new Float32Array(count);
  const aTheta = new Float32Array(count);
  const aSeed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    // pow > 1 biases density toward the center — the eye of the swirl.
    const r = 0.15 + 9.35 * Math.pow(Math.random(), 1.15);
    const th = Math.random() * Math.PI * 2;
    aR[i] = r;
    aTheta[i] = th;
    aSeed[i] = Math.random();
    position[i * 3] = Math.cos(th) * r;
    position[i * 3 + 1] = Math.sin(th) * r;
    position[i * 3 + 2] = 0;
  }
  return { position, aR, aTheta, aSeed };
}

export function ParticleOcean() {
  const matRef = useRef();
  const attrs = useMemo(() => buildSeaAttributes(COUNT), []);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: PREFERS_REDUCED ? 42.0 : 0 },
          uPixelRatio: { value: 1 },
          uBaseSize: { value: BASE_SIZE },
          uMotion: { value: PREFERS_REDUCED ? 0 : 1 },
          uBounds: { value: new THREE.Vector2(7, 4) },
        },
        vertexShader: SEA_VERT,
        fragmentShader: SEA_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  );

  useFrame((state) => {
    const m = matRef.current;
    if (!m) return;

    if (!PREFERS_REDUCED) {
      m.uniforms.uTime.value = state.clock.elapsedTime;
    }
    m.uniforms.uPixelRatio.value = Math.min(state.gl.getPixelRatio(), 2);

    // World half-extents of the z = -2 plane, for the edge fade.
    const dist = state.camera.position.z + 2;
    const fov = (state.camera.fov || 50) * (Math.PI / 180);
    const h = 2 * dist * Math.tan(fov / 2);
    const w = h * (state.size.width / state.size.height);
    m.uniforms.uBounds.value.set(w / 2, h / 2);

    // A whisper of camera sway — just enough that the Z-wave reads
    // as real depth (parallax between the sea and the wordmark).
    if (!PREFERS_REDUCED) {
      const t = state.clock.elapsedTime;
      state.camera.position.x = Math.sin(t * 0.05) * 0.35;
      state.camera.position.y = Math.cos(t * 0.041) * 0.16;
      state.camera.lookAt(0, 0, 0);
    }
  });

  return (
    <group position={[0, 0, -2]}>
      <points frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[attrs.position, 3]}
          />
          <bufferAttribute attach="attributes-aR" args={[attrs.aR, 1]} />
          <bufferAttribute
            attach="attributes-aTheta"
            args={[attrs.aTheta, 1]}
          />
          <bufferAttribute attach="attributes-aSeed" args={[attrs.aSeed, 1]} />
        </bufferGeometry>
        <primitive object={material} ref={matRef} attach="material" />
      </points>
    </group>
  );
}
