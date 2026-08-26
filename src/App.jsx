import { Suspense, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { Preload } from "@react-three/drei";
import { ParticleOcean, IS_MOBILE } from "./components/ParticleOcean";
import { InkWordmark } from "./components/InkWordmark";
import { AboutUs } from "./components/AboutUs";
import "./styles.css";

/* Revert path: EnsoTide.jsx and GlassText.jsx remain in
   src/components, unimported. To restore that version, re-import
   them here and re-add the spotLights + Environment/Lightformer
   block from git history (they were removed because nothing in
   this scene is lit — all materials are custom shaders now). */

export default function App() {
  const [aboutOpen, setAboutOpen] = useState(false);

  return (
    <>
      <Canvas
        camera={{ position: [0, 0, 7], fov: 50 }}
        dpr={IS_MOBILE ? [1, 1.5] : [1, 2]}
        gl={{ antialias: true, alpha: false }}
        frameloop={aboutOpen ? "never" : "always"}
      >
        <color attach="background" args={["#000000"]} />

        <Suspense fallback={null}>
          <ParticleOcean />
          <InkWordmark />
          <Preload all />
        </Suspense>
      </Canvas>

      <AboutUs
        open={aboutOpen}
        onOpen={() => setAboutOpen(true)}
        onClose={() => setAboutOpen(false)}
      />
    </>
  );
}
