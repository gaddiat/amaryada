import { useMemo } from "react";
import * as THREE from "three";
import { SVGLoader } from "three-stdlib";
import { useLoader, useThree } from "@react-three/fiber";
import { Center, Float, MeshTransmissionMaterial } from "@react-three/drei";

// PRELOAD: Fetches the SVG instantly so there is no stutter
useLoader.preload(SVGLoader, "/amaryada.svg");

export function GlassText() {
  const { viewport } = useThree();

  // Load and parse the SVG file from your public folder
  const svgData = useLoader(SVGLoader, "/amaryada.svg");

  // Convert SVG paths into Three.js 2D shapes
  const shapes = useMemo(() => {
    return svgData.paths.map((p) => p.toShapes(true));
  }, [svgData]);

  // 🎛️ TWEAK SIZE HERE: Adjust the division number (e.g., 2000) to scale the SVG
  const svgScale = Math.max(0.005, Math.min(viewport.width / 1300, 0.015));

  return (
    <Float speed={1.5} rotationIntensity={0.2} floatIntensity={0.5}>
      <Center>
        {/* SVG coordinates are natively upside-down compared to 3D space, so we flip it on the X-axis (Math.PI) */}
        <group scale={svgScale} rotation={[Math.PI, 0, 0]}>
          {shapes.map((shapeArray, index) =>
            shapeArray.map((shape, shapeIndex) => (
              <mesh key={`${index}-${shapeIndex}`}>
                {/* This turns the flat 2D shape into a 3D object */}
                <extrudeGeometry
                  args={[
                    shape,
                    {
                      depth: 10, // Thickness of the extrusion
                      bevelEnabled: true,
                      bevelThickness: 1.5,
                      bevelSize: 0.5,
                      bevelSegments: 15, // High segments for smooth glass edges
                    },
                  ]}
                />

                {/* Adjusted for micro-scale SVG geometry */}
                <MeshTransmissionMaterial
                  color="#ffffff"
                  transmission={1} // Pushed to 1 for solid glass volume
                  opacity={1}
                  // 🔬 THE CRUCIAL FIXES: Match the world-scale depth
                  thickness={0.15}
                  backsideThickness={0.05}
                  // 💎 PHYSICAL ACCURACY
                  ior={1.5} // 1.5 is physical glass. (1.35 was water, making it look thinner)
                  roughness={0.15} // Slightly higher roughness so the center catches light
                  chromaticAberration={0.04}
                  backside={true}
                  samples={12}
                  resolution={1024}
                  // Add a tiny bit of distortion to give the internal glass some organic volume
                  distortion={0.1}
                  distortionScale={0.1}
                />
              </mesh>
            )),
          )}
        </group>
      </Center>
    </Float>
  );
}
