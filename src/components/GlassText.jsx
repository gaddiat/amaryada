import { useMemo, useRef } from "react";
import { SVGLoader, FontLoader, TextGeometry } from "three-stdlib";
import { useLoader, useThree, useFrame } from "@react-three/fiber";
import { Center, Float, MeshTransmissionMaterial } from "@react-three/drei";
import { ENSO_TIMING, IS_MOBILE, PREFERS_REDUCED } from "./EnsoTide";

/* ────────────────────────────────────────────────────────────
   TEXT VARIANT SWITCH
   "ENGLISH"    → Latin wordmark via TextGeometry + font JSON (active)
   "DEVANAGARI" → Devanagari wordmark via /amaryada.svg
   ──────────────────────────────────────────────────────────── */
const TEXT_MODE = "ENGLISH"; // "ENGLISH" | "DEVANAGARI"

const DISPLAY_TEXT = "amaryada";
const FONT_URL = "/NotoSansDevanagari-Regular.json";

const TARGET_WIDTH_RATIO = 0.78;
const MAX_HEIGHT_RATIO = 0.32;

/* ── The glass recipe ────────────────────────────────────────
   Dark-body glass: the environment is mostly black with thin
   bright streaks (see App.jsx), so faces stay dark while bevels
   catch light. thickness gives enough refraction volume for the
   white ink stroke to visibly BEND through the letters.
   Tuning:
   • too dark / hard to see  → raise envMapIntensity (try 1.5)
   • too milky / flat white  → lower envMapIntensity, check no
     large lightformers were added back to the Environment
   • want more bend          → raise thickness (0.7 max recommended)
   ──────────────────────────────────────────────────────────── */
const GLASS_MATERIAL_PROPS = {
  color: "#ffffff",
  transmission: 1,
  opacity: 1,
  thickness: 0.5, // real refraction volume — the stroke bends through it
  backsideThickness: 0.18,
  ior: 1.45,
  roughness: 0.05, // near-polished — no frosted milkiness
  chromaticAberration: 0.05,
  backside: true,
  samples: 6, // low roughness ⇒ blur is negligible; fewer samples, faster
  resolution: 1024,
  // Depth absorption: thick glass reads darker than thin edges —
  // the physical cue that makes extruded letters read as solid glass.
  attenuationColor: "#8a8a8a",
  attenuationDistance: 1.6,
  envMapIntensity: 1.1,
};

const glassProps = {
  ...GLASS_MATERIAL_PROPS,
  ...(IS_MOBILE ? { samples: 6, resolution: 512 } : {}),
};

const ENTRANCE_PROPS = { transmission: 0.001, opacity: 0, transparent: true };

const floatProps = PREFERS_REDUCED
  ? { speed: 0, rotationIntensity: 0, floatIntensity: 0 }
  : { speed: 1.5, rotationIntensity: 0.2, floatIntensity: 0.5 };

if (TEXT_MODE === "DEVANAGARI") {
  useLoader.preload(SVGLoader, "/amaryada.svg");
}

/* ── Entrance: ceramic → glass, synced to the enso stroke ── */

function useWordmarkEntrance() {
  const groupRef = useRef();
  const matsRef = useRef([]);

  useFrame((state) => {
    const g = groupRef.current;
    if (!g) return;

    const t = PREFERS_REDUCED ? Infinity : state.clock.elapsedTime;
    const p = Math.min(
      Math.max(
        (t - ENSO_TIMING.WORD_BEGIN) /
          (ENSO_TIMING.WORD_END - ENSO_TIMING.WORD_BEGIN),
        0,
      ),
      1,
    );
    const e = 1 - Math.pow(1 - p, 3);

    g.scale.setScalar(0.94 + 0.06 * e);
    g.visible = p > 0;

    for (const m of matsRef.current) {
      if (!m) continue;
      m.opacity = Math.min(1, p * 4);
      m.transmission = Math.max(0.001, e);
      if (p >= 1) {
        m.opacity = 1;
        m.transmission = 1;
        m.transparent = false;
      }
    }
  });

  const addMat = (m) => {
    if (m && !matsRef.current.includes(m)) matsRef.current.push(m);
  };

  return { groupRef, addMat };
}

/* ── English wordmark ── */

function EnglishGlassText() {
  const { viewport } = useThree();
  const font = useLoader(FontLoader, FONT_URL);
  const { groupRef, addMat } = useWordmarkEntrance();

  const { geometry, baseWidth } = useMemo(() => {
    const geo = new TextGeometry(DISPLAY_TEXT, {
      font,
      size: 1,
      // Deep extrusion = real glass volume. The letters are no longer
      // a thin sticker; light travels through them.
      height: 0.22,
      depth: 0.22,
      curveSegments: 12,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.015,
      bevelSegments: 6,
    });
    geo.computeBoundingBox();
    const width = geo.boundingBox
      ? geo.boundingBox.max.x - geo.boundingBox.min.x
      : 0;
    return { geometry: geo, baseWidth: width };
  }, [font]);

  const scale = useMemo(() => {
    if (!baseWidth || !isFinite(baseWidth)) {
      console.warn(
        `[GlassText] Text geometry is empty. If the wordmark is blank, the font at ${FONT_URL} has no Latin glyphs — generate one at https://gero3.github.io/facetype.js/ and update FONT_URL.`,
      );
      return 1;
    }
    return Math.min(
      (viewport.width * TARGET_WIDTH_RATIO) / baseWidth,
      viewport.height * MAX_HEIGHT_RATIO,
    );
  }, [baseWidth, viewport.width, viewport.height]);

  return (
    <Float {...floatProps}>
      <group ref={groupRef}>
        <group scale={scale}>
          <Center>
            <mesh geometry={geometry}>
              <MeshTransmissionMaterial
                ref={addMat}
                {...glassProps}
                {...ENTRANCE_PROPS}
              />
            </mesh>
          </Center>
        </group>
      </group>
    </Float>
  );
}

/* ── Devanagari wordmark (preserved — set TEXT_MODE to return) ── */

function DevanagariGlassText() {
  const { viewport } = useThree();
  const svgData = useLoader(SVGLoader, "/amaryada.svg");
  const { groupRef, addMat } = useWordmarkEntrance();

  const shapes = useMemo(() => {
    return svgData.paths.map((p) => p.toShapes(true));
  }, [svgData]);

  const svgScale = Math.max(0.005, Math.min(viewport.width / 1300, 0.015));

  return (
    <Float {...floatProps}>
      <group ref={groupRef}>
        <Center>
          <group scale={svgScale} rotation={[Math.PI, 0, 0]}>
            {shapes.map((shapeArray, index) =>
              shapeArray.map((shape, shapeIndex) => (
                <mesh key={`${index}-${shapeIndex}`}>
                  <extrudeGeometry
                    args={[
                      shape,
                      {
                        depth: 10,
                        bevelEnabled: true,
                        bevelThickness: 1.5,
                        bevelSize: 0.5,
                        bevelSegments: 15,
                      },
                    ]}
                  />
                  <MeshTransmissionMaterial
                    ref={addMat}
                    {...glassProps}
                    {...ENTRANCE_PROPS}
                  />
                </mesh>
              )),
            )}
          </group>
        </Center>
      </group>
    </Float>
  );
}

export function GlassText() {
  return TEXT_MODE === "DEVANAGARI" ? (
    <DevanagariGlassText />
  ) : (
    <EnglishGlassText />
  );
}
