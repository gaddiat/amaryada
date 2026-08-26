import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { GLSL_SHARED, IS_MOBILE, PREFERS_REDUCED } from "./ParticleOcean";

/* ────────────────────────────────────────────────────────────
   INK WORDMARK — the name, written in the same ink as the sea
   The letterforms are drawn to an offscreen canvas (real webfont,
   guaranteed glyphs), sampled into thousands of fine particles.
   On load the letters GATHER out of the surrounding flow; after
   that the name simply shimmers in place while the ocean's wave
   rolls gently through it — one medium, one motion.
   ──────────────────────────────────────────────────────────── */

const WORD = "amaryada";
const FONT_STACK = `Manrope, "Helvetica Neue", Helvetica, Arial, sans-serif`;
const CANVAS_W = 1600;
const FONT_SIZE = 220;
const TRACKING_EM = 0.12; // letter-spacing, in ems

const INTRO_BEGIN = 1.0; // gather starts (sea has just faded in)
const INTRO_SPAN = 1.6; // left-to-right write-on stagger
const INTRO_DUR = 1.7; // per-particle travel time

const GHOST_OPACITY = 0.16; // the faint crisp text underneath
const WORD_BASE_SIZE = IS_MOBILE ? 56 : 42; // finer grain than the sea

/* Build the particle targets by sampling rendered letterforms. */
function buildWordData() {
  const H = Math.round(FONT_SIZE * 1.3);
  const canvas = document.createElement("canvas");
  canvas.width = CANVAS_W;
  canvas.height = H;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });

  ctx.font = `200 ${FONT_SIZE}px ${FONT_STACK}`;
  ctx.fillStyle = "#ffffff";
  ctx.textBaseline = "alphabetic";

  // Draw per-character so we control the letter-spacing.
  const chars = [...WORD];
  const widths = chars.map((c) => ctx.measureText(c).width);
  const track = FONT_SIZE * TRACKING_EM;
  const total = widths.reduce((a, b) => a + b, 0) + track * (chars.length - 1);
  let x = (CANVAS_W - total) / 2;
  const baseline = Math.round(FONT_SIZE * 1.02);
  chars.forEach((c, i) => {
    ctx.fillText(c, x, baseline);
    x += widths[i] + track;
  });

  const img = ctx.getImageData(0, 0, CANVAS_W, H).data;
  const step = IS_MOBILE ? 4 : 2;
  const aspect = H / CANVAS_W;

  const targets = [];
  const scatters = [];
  const seeds = [];
  const delays = [];

  for (let py = 0; py < H; py += step) {
    for (let px = 0; px < CANVAS_W; px += step) {
      if (img[(py * CANVAS_W + px) * 4 + 3] < 120) continue;

      // Jitter within the cell — no visible sampling grid.
      const jx = (Math.random() - 0.5) * step;
      const jy = (Math.random() - 0.5) * step;

      // Word units: x in [-0.5, 0.5]; y preserves the aspect ratio.
      const tx = (px + jx) / CANVAS_W - 0.5;
      const ty = (0.5 - (py + jy) / H) * aspect;

      // Scatter origin: a wide ring beyond the screen edge.
      const ang = Math.random() * Math.PI * 2;
      const rad = 1.5 + Math.random() * 1.0;
      targets.push(tx, ty, 0);
      scatters.push(
        Math.cos(ang) * rad,
        Math.sin(ang) * rad * 0.7,
        (Math.random() - 0.5) * 0.5,
      );
      seeds.push(Math.random());
      // Write-on: left to right, softly randomized.
      const nd = Math.min(
        1,
        Math.max(0, tx + 0.5 + (Math.random() - 0.5) * 0.35),
      );
      delays.push(nd * INTRO_SPAN);
    }
  }

  return {
    targets: new Float32Array(targets),
    scatters: new Float32Array(scatters),
    seeds: new Float32Array(seeds),
    delays: new Float32Array(delays),
    aspect,
    canvas,
  };
}

const WORD_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uScale;
  uniform float uMotion;
  uniform float uBaseSize;
  attribute vec3  aScatter;
  attribute float aSeed;
  attribute float aDelay;
  varying float vAlpha;

  ${GLSL_SHARED}

  const float INTRO_BEGIN = 1.0;
  const float INTRO_DUR   = 1.7;

  void main(){
    float t = uTime;

    // Per-particle gather progress (left-to-right write-on).
    float p = clamp((t - INTRO_BEGIN - aDelay) / INTRO_DUR, 0.0, 1.0);
    float e = p * p * (3.0 - 2.0 * p);

    // The letters never sit perfectly still — a faint drift, like ink
    // suspended in water.
    vec2 drift = 0.010 * vec2(sin(t * 0.7 + aSeed * 6.2831),
                              cos(t * 0.6 + aSeed * 9.42)) * uMotion;

    vec3 target = vec3(position.xy + drift, 0.0);
    vec3 posU = mix(aScatter, target, e);
    vec3 world = posU * uScale;

    // The sea's own wave rolls gently through the name.
    float w = waveZ(world.xy, t);
    world.z += 0.16 * w * uMotion;

    float shimmer = 0.80 + 0.20 * sin(t * 1.1 + aSeed * 6.2831);
    // Density now provides the brightness — slightly dimmer per-particle
    // keeps the shimmer alive instead of saturating to flat white.
    vAlpha = 0.72 * shimmer * smoothstep(0.0, 0.55, p) * (1.0 + 0.15 * w);

    float sz = (0.6 + 0.8 * hash(aSeed * 13.7)) * (1.0 + 0.10 * w);

    vec4 mv = modelViewMatrix * vec4(world, 1.0);
    gl_PointSize = uBaseSize * uPixelRatio * sz / max(-mv.z, 0.1);
    if (vAlpha < 0.004) gl_PointSize = 0.0;
    gl_Position = projectionMatrix * mv;
  }
`;

const WORD_FRAG = /* glsl */ `
  varying float vAlpha;
  void main(){
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    gl_FragColor = vec4(vec3(1.0), pow(1.0 - d * 2.0, 3.0) * vAlpha);
  }
`;

export function InkWordmark() {
  const [data, setData] = useState(null);

  // Wait for the webfont, then sample the letterforms.
  // If the font can't load (offline), the stack falls back automatically.
  useEffect(() => {
    let alive = true;
    const draw = () => {
      if (alive) setData(buildWordData());
    };
    if (document.fonts?.load) {
      document.fonts
        .load(`200 ${FONT_SIZE}px Manrope`)
        .catch(() => {})
        .finally(draw);
    } else {
      draw();
    }
    return () => {
      alive = false;
    };
  }, []);

  const matRef = useRef();
  const ghostMatRef = useRef();
  const ghostMeshRef = useRef();

  const texture = useMemo(
    () => (data ? new THREE.CanvasTexture(data.canvas) : null),
    [data],
  );

  const material = useMemo(() => {
    if (!data) return null;
    const t = texture;
    if (t) t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: {
          value: PREFERS_REDUCED ? INTRO_BEGIN + INTRO_SPAN + INTRO_DUR + 1 : 0,
        },
        uPixelRatio: { value: 1 },
        uScale: { value: 6 },
        uMotion: { value: PREFERS_REDUCED ? 0 : 1 },
        uBaseSize: { value: WORD_BASE_SIZE },
      },
      vertexShader: WORD_VERT,
      fragmentShader: WORD_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
  }, [data, texture]);

  useFrame((state) => {
    const m = matRef.current;
    if (!m) return;

    if (!PREFERS_REDUCED) {
      m.uniforms.uTime.value = state.clock.elapsedTime;
    }
    m.uniforms.uPixelRatio.value = Math.min(state.gl.getPixelRatio(), 2);

    // Fit the word: ~72% of screen width, capped by height.
    const uScale = Math.min(
      state.viewport.width * 0.72,
      state.viewport.height * 1.5,
    );
    m.uniforms.uScale.value = uScale;

    if (ghostMeshRef.current) {
      ghostMeshRef.current.scale.setScalar(uScale);
    }
    if (ghostMatRef.current) {
      const t = PREFERS_REDUCED
        ? INTRO_BEGIN + INTRO_SPAN + INTRO_DUR
        : state.clock.elapsedTime;
      const p = Math.min(Math.max((t - INTRO_BEGIN) / 2.5, 0), 1);
      ghostMatRef.current.opacity = GHOST_OPACITY * p;
      ghostMeshRef.current.visible = p > 0.01;
    }
  });

  if (!data || !material) return null;

  return (
    <>
      {/* Whisper-faint crisp letterforms — guarantees clean edges and
          readability under the particle word. */}
      <mesh ref={ghostMeshRef} renderOrder={1}>
        <planeGeometry args={[1, data.aspect]} />
        <meshBasicMaterial
          ref={ghostMatRef}
          map={texture}
          transparent
          opacity={0}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {/* The name, written in the same ink as the sea. */}
      <points renderOrder={2} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[data.targets, 3]}
          />
          <bufferAttribute
            attach="attributes-aScatter"
            args={[data.scatters, 3]}
          />
          <bufferAttribute attach="attributes-aSeed" args={[data.seeds, 1]} />
          <bufferAttribute attach="attributes-aDelay" args={[data.delays, 1]} />
        </bufferGeometry>
        <primitive object={material} ref={matRef} attach="material" />
      </points>
    </>
  );
}
