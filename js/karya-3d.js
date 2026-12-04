import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { BokehPass } from "three/addons/postprocessing/BokehPass.js";

const canvas = document.getElementById("blackholeCanvas");
const lensFlare = document.querySelector(".lens-flare");
const workSection = document.getElementById("work");
const enterOrbitBtn = document.getElementById("enterOrbitBtn");

const loaderEl = document.getElementById("bhLoader");
const loaderLabel = document.getElementById("bhLoaderLabel");
const loaderPercent = document.getElementById("bhLoaderPercent");
const loaderBar = document.getElementById("bhLoaderBar");

const setLoaderProgress = percent => {
    const clamped = Math.max(0, Math.min(100, Math.round(percent)));
    if (loaderPercent) loaderPercent.textContent = `${clamped}%`;
    if (loaderBar) loaderBar.style.transform = `scaleX(${clamped / 100})`;
};

const hideLoader = () => {
    if (!loaderEl) return;
    loaderEl.classList.add("is-loaded");
    loaderEl.setAttribute("aria-hidden", "true");
};

const showLoaderError = () => {
    if (!loaderEl) return;
    loaderEl.classList.add("is-error");
    if (loaderLabel) loaderLabel.textContent = "SIMULASI 3D TIDAK TERSEDIA";
    if (loaderPercent) loaderPercent.textContent = "—";
    setTimeout(hideLoader, 1800);
};

if (canvas && workSection) {
    initBlackHoleScene().catch(error => {
        console.error("Gagal memuat latar 3D black hole.", error);
        showLoaderError();

        // Fallback so Orbit Deck remains accessible if WebGL/GLB fails
        const toggleFallback = () => workSection.classList.toggle("is-closeup");
        enterOrbitBtn?.addEventListener("click", toggleFallback);
        document.getElementById("orbitEscape")?.addEventListener("click", () => {
            workSection.classList.remove("is-closeup");
        });
        window.addEventListener("blackhole:escape", () => {
            workSection.classList.remove("is-closeup");
        });
    });
}

async function initBlackHoleScene() {
    // =================================================
    // RENDERER
    // =================================================
    const renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: window.devicePixelRatio < 2,
        powerPreference: "high-performance"
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;

    // =================================================
    // SCENE & LIGHTING
    // =================================================
    const scene = new THREE.Scene();

    scene.add(new THREE.HemisphereLight(0xb8a4ff, 0x120b1e, 0.85));

    const keyLight = new THREE.DirectionalLight(0xffd5a5, 1.4);
    keyLight.position.set(-5, 9, 8);
    scene.add(keyLight);

    const diskLight = new THREE.PointLight(0xff7b32, 18, 30, 2);
    diskLight.position.set(1, 1.4, 2);
    scene.add(diskLight);

    // =================================================
    // CAMERA & ORBIT CONTROLS
    // =================================================
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    camera.position.set(0, 2.1, 15);

    const cameraLookTarget = new THREE.Vector3(0, 0.9, 0);
    camera.lookAt(cameraLookTarget);

    const controls = new OrbitControls(camera, canvas);
    controls.target.copy(cameraLookTarget);
    controls.enableDamping = true;
    controls.dampingFactor = 0.055;
    controls.enablePan = false;
    controls.rotateSpeed = 0.65;
    controls.zoomSpeed = 0.75;
    controls.minDistance = 4.2;
    controls.maxDistance = 20;
    controls.minPolarAngle = Math.PI * 0.25;
    controls.maxPolarAngle = Math.PI * 0.72;
    controls.update();

    // =================================================
    // LOAD MODEL WITH REAL-TIME PROGRESS
    // =================================================
    setLoaderProgress(0);

    const gltf = await new GLTFLoader().loadAsync("models/black_hole.glb", event => {
        if (event.lengthComputable && event.total > 0) {
            const pct = Math.min(99, (event.loaded / event.total) * 100);
            setLoaderProgress(pct);
        } else if (event.loaded > 0) {
            const estimatedPct = Math.min(95, (1 - Math.exp(-event.loaded / 2500000)) * 95);
            setLoaderProgress(estimatedPct);
        }
    });

    const model = gltf.scene;

    // Hapus planet apabila ada.
    const planet = model.getObjectByName("Planet");
    if (planet) {
        planet.removeFromParent();
    }

    // =================================================
    // MATERIAL PALETTE
    // =================================================
    const materialPalette = {
        black_hole_blackoutside: { color: "#21130f", emissive: "#24100a", intensity: 0.22 },
        black_hole_light3: { color: "#823018", emissive: "#9b2d0b", intensity: 0.75 },
        black_hole_light2: { color: "#ff7a24", emissive: "#ff6418", intensity: 2.1 },
        black_hole_light1: { color: "#fff0c2", emissive: "#ffd27a", intensity: 3.2 },
        black_hole_center: { color: "#050308", emissive: "#000000", intensity: 0 },
        ring: { color: "#36251d", emissive: "#30150b", intensity: 0.18 },
        ring2: { color: "#b66b3e", emissive: "#a34419", intensity: 0.65 }
    };

    model.traverse(object => {
        if (!object.isMesh) return;

        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach(material => {
            const palette = materialPalette[material.name];
            if (!palette) return;

            material.color.set(palette.color);
            material.emissive.set(palette.emissive);
            material.emissiveIntensity = palette.intensity;
            material.needsUpdate = true;
        });
    });

    // =================================================
    // CENTER & NORMALIZE MODEL
    // =================================================
    model.updateMatrixWorld(true);

    const bounds = new THREE.Box3().setFromObject(model);
    const center = bounds.getCenter(new THREE.Vector3());
    const size = bounds.getSize(new THREE.Vector3());
    const maxDimension = Math.max(size.x, size.y, size.z);

    if (!Number.isFinite(maxDimension) || maxDimension <= 0) {
        throw new Error("Model black hole tidak memiliki ukuran yang valid.");
    }

    model.position.sub(center);

    // =================================================
    // DISK ORBIT RIGS
    // =================================================
    const disk = model.getObjectByName("black_hole_ring");
    const innerDisk = model.getObjectByName("black_hole");

    if (!disk || !disk.parent || !innerDisk) {
        const nodeNames = [];
        model.traverse(object => {
            if (object.name) nodeNames.push(object.name);
        });
        throw new Error(`Piringan black hole tidak ditemukan. Node model: ${nodeNames.join(", ")}`);
    }

    const orbitingMaterials = new Set([
        "black_hole_light3",
        "black_hole_light2",
        "black_hole_light1",
        "black_hole_distortion"
    ]);

    const innerDiskMeshes = innerDisk.children.filter(object => {
        if (!object.isMesh) return false;
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        return materials.some(material => orbitingMaterials.has(material.name));
    });

    if (innerDiskMeshes.length === 0) {
        throw new Error("Lapisan piringan bagian dalam tidak ditemukan di dalam model.");
    }

    const orientationRig = new THREE.Group();
    scene.add(orientationRig);
    orientationRig.add(model);

    orientationRig.scale.setScalar(20 / maxDimension);
    orientationRig.rotation.y = Math.PI;
    orientationRig.rotation.z = -0.45;

    const diskSpinRig = new THREE.Group();
    disk.parent.add(diskSpinRig);
    diskSpinRig.add(disk);

    const innerDiskSpinRig = new THREE.Group();
    innerDisk.add(innerDiskSpinRig);
    innerDiskMeshes.forEach(mesh => innerDiskSpinRig.attach(mesh));

    // =================================================
    // POST-PROCESSING (BOKEH + BLOOM)
    // =================================================
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));

    const bokehPass = new BokehPass(scene, camera, {
        focus: camera.position.distanceTo(controls.target),
        aperture: 0.0025,
        maxblur: 0.015
    });
    composer.addPass(bokehPass);

    composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.9, 0.8, 0.55));

    // =================================================
    // STATE & VIEW TRANSITIONS
    // =================================================
    const ROTATION_SPEED = Math.PI * 2;
    const CLOSE_UP_ROTATION_SPEED = (Math.PI * 2) / 5;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    const homeCameraPosition = camera.position.clone();
    const homeCameraTarget = cameraLookTarget.clone();

    const getCloseUpFraming = () => {
        const isMobile = window.innerWidth <= 800;
        return isMobile
            ? {
                position: new THREE.Vector3(0, 1.45, 5.9),
                target: new THREE.Vector3(0, -0.65, 0)
            }
            : {
                position: new THREE.Vector3(0.3, 1.3, 5.4),
                target: new THREE.Vector3(1.35, 0.4, 0)
            };
    };

    let isCloseUp = false;
    let viewTransition = null;
    let animationFrame = 0;
    let previousFrameTime = 0;
    let rotationAngle = 0;
    let isInView = false;

    const render = () => {
        if (bokehPass.enabled && bokehPass.uniforms?.focus) {
            bokehPass.uniforms.focus.value = camera.position.distanceTo(controls.target);
        }
        composer.render();
    };

    const toggleView = () => {
        isCloseUp = !isCloseUp;
        canvas.setAttribute("aria-pressed", String(isCloseUp));
        canvas.setAttribute(
            "aria-label",
            isCloseUp ? "Kembalikan sudut pandang awal" : "Ubah sudut pandang black hole"
        );
        workSection.classList.toggle("is-closeup", isCloseUp);

        const closeFraming = getCloseUpFraming();
        const targetPosition = isCloseUp ? closeFraming.position : homeCameraPosition;
        const targetLookAt = isCloseUp ? closeFraming.target : homeCameraTarget;
        bokehPass.enabled = !isCloseUp;

        if (reduceMotion.matches) {
            camera.position.copy(targetPosition);
            controls.target.copy(targetLookAt);
            controls.update();
            render();
            return;
        }

        viewTransition = {
            startedAt: performance.now(),
            duration: 1200,
            fromPosition: camera.position.clone(),
            fromTarget: controls.target.clone(),
            toPosition: targetPosition.clone(),
            toTarget: targetLookAt.clone()
        };
        startLoop();
    };

    // Distinguish clean click/tap from OrbitControls drag
    let pointerDownPos = null;
    canvas.addEventListener("pointerdown", event => {
        if (event.button !== 0) return;
        pointerDownPos = { x: event.clientX, y: event.clientY };
    });

    canvas.addEventListener("pointerup", event => {
        if (!pointerDownPos || event.button !== 0) return;
        const dx = event.clientX - pointerDownPos.x;
        const dy = event.clientY - pointerDownPos.y;
        pointerDownPos = null;
        if (Math.hypot(dx, dy) <= 6) {
            toggleView();
        }
    });

    canvas.addEventListener("pointercancel", () => {
        pointerDownPos = null;
    });

    if (enterOrbitBtn) {
        enterOrbitBtn.addEventListener("click", toggleView);
    }

    const orbitEscapeBtn = document.getElementById("orbitEscape");
    if (orbitEscapeBtn) {
        orbitEscapeBtn.addEventListener("click", () => {
            if (isCloseUp) toggleView();
        });
    }

    canvas.addEventListener("keydown", event => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        toggleView();
    });

    // Listen to OrbitControls interaction
    controls.addEventListener("start", () => {
        canvas.classList.add("is-dragging");
        viewTransition = null;
    });

    controls.addEventListener("end", () => {
        canvas.classList.remove("is-dragging");
    });

    controls.addEventListener("change", () => {
        if (reduceMotion.matches) render();
    });

    // Expose safe Escape exit for external carousel script
    window.addEventListener("blackhole:escape", () => {
        if (isCloseUp) toggleView();
    });

    // =================================================
    // RESIZE
    // =================================================
    const resize = () => {
        const { width, height } = canvas.getBoundingClientRect();
        if (!width || !height) return;

        renderer.setSize(width, height, false);
        composer.setSize(width, height);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        render();
    };

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);
    window.addEventListener("resize", resize, { passive: true });
    resize();

    // =================================================
    // ANIMATION LOOP
    // =================================================
    const stopLoop = () => {
        if (animationFrame) cancelAnimationFrame(animationFrame);
        animationFrame = 0;
        previousFrameTime = 0;
    };

    const animate = now => {
        animationFrame = 0;

        if ((!isInView && !viewTransition) || document.hidden || reduceMotion.matches) {
            previousFrameTime = 0;
            return;
        }

        const deltaTime = previousFrameTime ? Math.min((now - previousFrameTime) / 1000, 0.05) : 0;
        previousFrameTime = now;

        if (viewTransition) {
            const progress = Math.min((now - viewTransition.startedAt) / viewTransition.duration, 1);
            const easedProgress = 1 - Math.pow(1 - progress, 3);

            camera.position.lerpVectors(
                viewTransition.fromPosition,
                viewTransition.toPosition,
                easedProgress
            );
            controls.target.lerpVectors(
                viewTransition.fromTarget,
                viewTransition.toTarget,
                easedProgress
            );

            if (progress === 1) {
                viewTransition = null;
            }
        }

        controls.update();

        const rotationSpeed = isCloseUp ? CLOSE_UP_ROTATION_SPEED : ROTATION_SPEED;
        diskSpinRig.rotation.y += rotationSpeed * deltaTime;
        innerDiskSpinRig.rotation.z += rotationSpeed * deltaTime;
        rotationAngle = (rotationAngle + rotationSpeed * deltaTime) % (Math.PI * 2);

        if (lensFlare) {
            const fastPulse = (Math.sin(rotationAngle * 8) + 1) / 2;
            const shimmer = (Math.sin(rotationAngle * 16 + 1.1) + 1) / 2;
            const sharpGlint = Math.pow(Math.max(0, Math.sin(rotationAngle * 4)), 12);

            const flareOpacity = Math.min(
                1,
                0.12 + fastPulse * 0.36 + shimmer * 0.16 + sharpGlint * 0.34
            );
            const flareScale = 0.9 + fastPulse * 0.14 + shimmer * 0.08 + sharpGlint * 0.18;

            lensFlare.style.setProperty("--flare-opacity", flareOpacity.toFixed(3));
            lensFlare.style.setProperty("--flare-scale", flareScale.toFixed(3));
        }

        render();
        animationFrame = requestAnimationFrame(animate);
    };

    const startLoop = () => {
        if (animationFrame || (!isInView && !viewTransition) || document.hidden || reduceMotion.matches) {
            return;
        }
        previousFrameTime = 0;
        animationFrame = requestAnimationFrame(animate);
    };

    // =================================================
    // VISIBILITY & REDUCED MOTION
    // =================================================
    const visibilityObserver = new IntersectionObserver(([entry]) => {
        isInView = entry.isIntersecting;
        if (isInView) startLoop();
        else stopLoop();
    });
    visibilityObserver.observe(workSection);

    document.addEventListener("visibilitychange", () => {
        if (document.hidden) stopLoop();
        else startLoop();
    });

    reduceMotion.addEventListener("change", () => {
        if (reduceMotion.matches) {
            stopLoop();
            render();
        } else {
            startLoop();
        }
    });

    // =================================================
    // INITIAL RENDER & FADE OUT LOADER
    // =================================================
    render();
    setLoaderProgress(100);
    setTimeout(hideLoader, 180);
}
