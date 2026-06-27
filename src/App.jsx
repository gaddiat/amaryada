import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { Environment, Lightformer, Preload } from "@react-three/drei";
import { WaterRipples } from "./components/WaterRipples";
import { GlassText } from "./components/GlassText";
import "./styles.css";

export default function App() {
  return (
    <Canvas
      camera={{ position: [0, 0, 7], fov: 50 }}
      dpr={[1, 2]}
      gl={{ antialias: true, alpha: false }}
    >
      <color attach="background" args={["#000000"]} />

      <spotLight
        position={[0, 5, 5]}
        angle={0.5}
        penumbra={1}
        intensity={2}
        color="#ffffff"
      />
      <spotLight
        position={[0, -5, 5]}
        angle={0.5}
        penumbra={1}
        intensity={1}
        color="#aaaaaa"
      />

      {/* Suspense allows the black background to show instantly while 3D assets load */}
      <Suspense fallback={null}>
        {/* frames={1} is a massive optimization. It bakes the lighting on frame 1 and stops calculating it! */}
        <Environment resolution={512} frames={1}>
          <Lightformer
            intensity={3}
            form="rect"
            color="white"
            position={[0, 4, -2]}
            scale={[20, 1, 1]}
          />
          <Lightformer
            intensity={2}
            form="rect"
            color="white"
            position={[0, -4, -2]}
            scale={[20, 1, 1]}
          />
          <Lightformer
            intensity={0.5}
            form="circle"
            color="white"
            position={[0, 0, -10]}
            scale={[10, 10, 1]}
          />
        </Environment>

        <WaterRipples />
        <GlassText />

        {/* Preload forces the GPU to compile all heavy shaders before revealing the scene, eliminating the stutter */}
        <Preload all />
      </Suspense>
    </Canvas>
  );
}
