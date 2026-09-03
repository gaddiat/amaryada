import { Suspense, useState, useEffect, useCallback } from "react";
import { Canvas } from "@react-three/fiber";
import { Preload } from "@react-three/drei";
import { ParticleOcean, IS_MOBILE } from "./components/ParticleOcean";
import { InkWordmark } from "./components/InkWordmark";
import { AboutUs } from "./components/AboutUs";
import "./styles.css";

const BASE_TITLE = "amaryada — Air-Gapped SEC Marketing Rule Audits for RIAs";

/* Routes the About overlay to the real URL /about-us.
   - Opening About pushes the URL; closing returns to /
   - Browser back/forward syncs the overlay via popstate
   - Direct visits to /about-us are recovered by 404.html + the
     restore script in index.html (GitHub Pages has no rewrites) */
function useAboutRoute() {
  const [aboutOpen, setAboutOpen] = useState(
    () =>
      typeof window !== "undefined" && window.location.pathname === "/about-us",
  );

  useEffect(() => {
    const sync = () => setAboutOpen(window.location.pathname === "/about-us");
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  const open = useCallback(() => {
    window.history.pushState(null, "", "/about-us");
    setAboutOpen(true);
  }, []);

  const close = useCallback(() => {
    window.history.pushState(null, "", "/");
    setAboutOpen(false);
  }, []);

  return { aboutOpen, open, close };
}

export default function App() {
  const { aboutOpen, open, close } = useAboutRoute();

  // The browser tab title follows the route.
  useEffect(() => {
    document.title = aboutOpen ? `About — ${BASE_TITLE}` : BASE_TITLE;
  }, [aboutOpen]);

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

      <AboutUs open={aboutOpen} onOpen={open} onClose={close} />
    </>
  );
}
