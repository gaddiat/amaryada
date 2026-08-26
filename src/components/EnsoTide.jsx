import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

/* ────────────────────────────────────────────────────────────
   ENSO TIDE — the breath and the tide
   A calligraphic ensō draws itself around the glass wordmark,
   dissolves into a suminagashi ink tide, regathers, and loops.
   Fully stateless: every particle's position is closed-form math
   from uTime — zero CPU per frame, no GPGPU, no buffer uploads.
   ──────────────────────────────────────────────────────────── */

// Exported so GlassText can choreograph its entrance in sync.
export const ENSO_TIMING = Object.freeze({
  DRAW_BEGIN: 0.3, // void beat before the brush touches
  DRAW_END: 2.5, // stroke completes
  WORD_BEGIN: 2.9, // GlassText entrance starts (read by GlassText)
  WORD_END: 3.7, // GlassText entrance ends
  RELEASE_BEGIN: 8.0, // tide starts leaving the circle
  RELEASE_SPAN: 32.0, // stagger: dry tail releases first, head last
  DISSOLVE_DUR: 12.0, // per-particle circle → tide transition
  GATHER_BEGIN: 108.0, // regather starts: head reforms first
  GATHER_SPAN: 22.0,
  GATHER_DUR: 12.0,
  PERIOD: 150.0, // full loop. [142,150) = the second breath (hold)
  THETA_START: 3.75, // head of the stroke, lower-left (~215°)
  SWEEP: 6.02, // 345° — never closes. That's the meaning.
});

export const IS_MOBILE =
  typeof navigator !== "undefined" &&
  (/Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.maxTouchPoints > 1 &&
      Math.min(screen.width, screen.height) < 820));

export const PREFERS_REDUCED =
  typeof window !== "undefined" &&
  !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// Quality tiers
const COUNT = IS_MOBILE ? 9000 : 20000;
const BASE_SIZE = IS_MOBILE ? 72 : 55; // point-sprite grain size (px @ dpr1)

/* ── Static per-particle identity (built once) ── */

function buildAttributes(count) {
  const position = new Float32Array(count * 3);
  const aT = new Float32Array(count); // position along the stroke 0→1
  const aU = new Float32Array(count); // offset across the brush, −1→1
  const aSeed = new Float32Array(count); // per-particle randomness

  for (let i = 0; i < count; i++) {
    const t = Math.random();
    const r = Math.random() * 2 - 1;
    aT[i] = t;
    // Exponent > 1 concentrates particles toward the stroke center —
    // dense ink core, sparse edges, like a real loaded brush.
    aU[i] = Math.sign(r) * Math.pow(Math.abs(r), 1.55);
    aSeed[i] = Math.random();

    // Base position on the unit circle (also gives a sane bounding sphere)
    const th = ENSO_TIMING.THETA_START + t * ENSO_TIMING.SWEEP;
    position[i * 3] = Math.cos(th);
    position[i * 3 + 1] = Math.sin(th);
    position[i * 3 + 2] = 0;
  }
  return { position, aT, aU, aSeed };
}

/* ── Shaders (timing constants injected from the single source of truth) ── */

const f = (n) => n.toFixed(2); // GLSL float-safe formatting

const VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uRadius;
  uniform float uBaseSize;

  attribute float aT;
  attribute float aU;
  attribute float aSeed;

  varying float vAlpha;
  varying float vBoost;

  const float THETA_START  = ${f(ENSO_TIMING.THETA_START)};
  const float SWEEP        = ${f(ENSO_TIMING.SWEEP)};
  const float PERIOD       = ${f(ENSO_TIMING.PERIOD)};
  const float DRAW_BEGIN   = ${f(ENSO_TIMING.DRAW_BEGIN)};
  const float DRAW_END     = ${f(ENSO_TIMING.DRAW_END)};
  const float RELEASE_BEGIN= ${f(ENSO_TIMING.RELEASE_BEGIN)};
  const float RELEASE_SPAN = ${f(ENSO_TIMING.RELEASE_SPAN)};
  const float DISSOLVE_DUR = ${f(ENSO_TIMING.DISSOLVE_DUR)};
  const float GATHER_BEGIN = ${f(ENSO_TIMING.GATHER_BEGIN)};
  const float GATHER_SPAN  = ${f(ENSO_TIMING.GATHER_SPAN)};
  const float GATHER_DUR   = ${f(ENSO_TIMING.GATHER_DUR)};

  const float STROKE_W = 0.10;  // stroke width as a fraction of radius
  const float OMEGA    = 0.22;  // suminagashi base spin (rad/s at center)

  float hash(float n){ return fract(sin(n) * 43758.5453123); }

  // Brush pressure along the stroke: press in, lift mid-stroke,
  // swell into the final curve, dry taper to nothing.
  float pressure(float t){
    float p = 0.55 + 0.45 * smoothstep(0.0, 0.14, t);
    p *= 1.0 - 0.30 * (smoothstep(0.26, 0.46, t) * (1.0 - smoothstep(0.52, 0.72, t)));
    p *= 1.0 + 0.20 * (smoothstep(0.80, 0.88, t) * (1.0 - smoothstep(0.93, 0.99, t)));
    p *= 1.0 - smoothstep(0.85, 1.0, t);
    return p;
  }

  // Calligraphic draw easing: confident entry, deceleration,
  // a slight flick of speed for the finish.
  float drawProgress(float time){
    if (time >= PERIOD) return 1.0;           // later cycles: circle already whole
    float x = clamp((time - DRAW_BEGIN) / (DRAW_END - DRAW_BEGIN), 0.0, 1.0);
    float e = 1.0 - pow(1.0 - x, 2.4);
    e = mix(e, x, 0.45 * smoothstep(0.82, 1.0, x));
    return e;
  }

  void main(){
    float tc = mod(uTime, PERIOD);

    // Per-particle staggered release (tail first) and regather (head first)
    float jit      = (hash(aSeed * 7.31) - 0.5) * 4.0;
    float tRelease = RELEASE_BEGIN + (1.0 - aT) * RELEASE_SPAN + jit;
    float tGather  = GATHER_BEGIN  + aT * GATHER_SPAN + jit * 0.5;
    float tide = smoothstep(tRelease, tRelease + DISSOLVE_DUR, tc)
               * (1.0 - smoothstep(tGather, tGather + GATHER_DUR, tc));

    float dp     = drawProgress(uTime);
    float drawn  = step(aT, dp);   // 1 once the brush has passed this particle

    /* ── The circle (unit radius; scaled by uRadius at the end) ── */
    float theta = THETA_START + aT * SWEEP + 0.02 * sin(uTime * 0.045);
    // Coherent hand wobble (two low frequencies) + per-particle grain
    float wob = 0.022 * sin(theta * 3.0 + 1.7)
              + 0.013 * sin(theta * 5.0 + 4.2)
              + 0.006 * sin(theta * 9.0 + aSeed * 6.2831);
    // The breath: barely-perceptible radius and thickness pulse
    float breath = 1.0 + 0.007 * sin(uTime * 0.55);
    float width  = pressure(aT) * STROKE_W * (1.0 + 0.06 * sin(uTime * 0.55 + 1.3));
    float dry    = smoothstep(0.86, 1.0, aT);   // the dry-brush tail
    vec2 dir     = vec2(cos(theta), sin(theta));
    vec2 circ    = dir * (breath * (1.0 + wob) + aU * width);
    // Dry bristles scatter and thin out
    circ += (vec2(hash(aSeed * 127.1), hash(aSeed * 311.7)) - 0.5) * (dry * 0.28);

    /* ── The tide (suminagashi via differential rotation) ──
       Inner fluid spins faster than outer, shearing the ring into
       spirals — the actual physics of ink marbling, closed-form. */
    float age = max(tc - tRelease, 0.0);
    float d0  = length(circ);
    float ang = atan(circ.y, circ.x) + (OMEGA / (0.35 + d0 * d0 * d0)) * age;
    vec2 orbit = vec2(cos(ang), sin(ang)) * (d0 * (1.0 + min(age * 0.010, 0.55)));
    float wake = min(age * 0.15, 1.0);
    vec2 flow = vec2(
      sin(orbit.y * 1.9 + uTime * 0.10 + aSeed * 6.2831)
        + 0.5 * sin(orbit.y * 0.6 - uTime * 0.05 + aSeed * 9.42),
      sin(orbit.x * 1.7 - uTime * 0.08 + aSeed * 3.14)
        + 0.5 * sin(orbit.x * 0.5 + uTime * 0.06 + aSeed * 4.71)
    );
    vec2 tidePos = orbit + flow * 0.16 * wake;

    vec2 unitPos = mix(circ, tidePos, tide);
    float z = tide * 0.5 * sin(aSeed * 6.2831 + uTime * 0.22); // parallax wander
    vec3 pos = vec3(unitPos * uRadius, z);

    /* ── Alpha: ink density, dryness, dilution, frame-edge fade ── */
    float a = 0.85;
    a *= 0.45 + 0.55 * sqrt(max(1.0 - aU * aU, 0.0)); // dense core, soft edges
    a *= 1.0 - 0.55 * dry;                            // dry tail is fainter
    a *= step(dry * 0.35, hash(aSeed * 57.3));        // some bristles shed entirely
    a *= mix(1.0, 0.42, tide);                        // ink dilutes into the tide
    a *= 1.0 - smoothstep(1.9, 3.1, length(unitPos)); // fade past the frame
    a *= drawn;                                        // not yet drawn → invisible

    // Wet-ink glow at the brush tip while the stroke is being drawn
    float drawing = step(uTime, DRAW_END + 0.3);
    float behind  = dp - aT;
    float glow    = drawing * step(0.0, behind) * (1.0 - smoothstep(0.0, 0.05, behind));
    vBoost = 1.0 + 1.7 * glow;
    vAlpha = a;

    float sz = 0.55 + 0.9 * hash(aSeed * 17.9); // varied grain size
    sz *= 1.0 + dry * 0.8;                      // dry bristles spread wide
    sz *= mix(1.0, 1.8, tide);                  // ink diffuses as it dilutes
    sz *= vBoost;                               // the wet tip blooms

    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = uBaseSize * uPixelRatio * sz / max(-mv.z, 0.1);
    gl_Position  = projectionMatrix * mv;
  }
`;

const FRAG = /* glsl */ `
  varying float vAlpha;
  varying float vBoost;

  void main(){
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float alpha = pow(1.0 - d * 2.0, 3.0) * vAlpha;
    gl_FragColor = vec4(vec3(vBoost), alpha);
  }
`;

/* ── Component ── */

export function EnsoTide() {
  const matRef = useRef();
  const attrs = useMemo(() => buildAttributes(COUNT), []);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uPixelRatio: { value: 1 },
          uRadius: { value: 4 },
          uBaseSize: { value: BASE_SIZE },
        },
        vertexShader: VERT,
        fragmentShader: FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  );

  useFrame((state) => {
    const m = matRef.current;
    if (!m) return;

    // Reduced motion: freeze time at a complete, still circle (t=5s:
    // stroke done, wordmark window passed, tide not yet released).
    m.uniforms.uTime.value = PREFERS_REDUCED ? 5.0 : state.clock.elapsedTime;
    m.uniforms.uPixelRatio.value = Math.min(state.gl.getPixelRatio(), 2);

    // World size of the z = −2 plane (camera looks down −z from z = 7).
    const dist = state.camera.position.z + 2;
    const fov = (state.camera.fov || 50) * (Math.PI / 180);
    const h = 2 * dist * Math.tan(fov / 2);
    const w = h * (state.size.width / state.size.height);

    // The complete ensō always fits the frame. On portrait screens the
    // wordmark sits inside it; on wide screens it straddles the circle —
    // both compositions are intentional and both read clearly.
    m.uniforms.uRadius.value = Math.min(h * 0.41, w * 0.46);
  });

  return (
    <points position={[0, 0, -2]} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          args={[attrs.position, 3]}
        />
        <bufferAttribute attach="attributes-aT" args={[attrs.aT, 1]} />
        <bufferAttribute attach="attributes-aU" args={[attrs.aU, 1]} />
        <bufferAttribute attach="attributes-aSeed" args={[attrs.aSeed, 1]} />
      </bufferGeometry>
      <primitive object={material} ref={matRef} attach="material" />
    </points>
  );
}
