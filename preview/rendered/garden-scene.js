import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { buildGardenModel, toScenePoint } from "./garden-model.js";
const markerHeights = new Map([
    ["xiaoxiang", 2.65],
    ["yihong", 3.4],
    ["hengwu", 2.7],
    ["daguan-tower", 3.45],
    ["garden-main-gate", 1.05],
]);
function disposeModel(model) {
    const geometries = new Set();
    const materials = new Set();
    model.traverse((object) => {
        if (!(object instanceof THREE.Mesh || object instanceof THREE.Line))
            return;
        geometries.add(object.geometry);
        const items = Array.isArray(object.material)
            ? object.material
            : [object.material];
        for (const material of items)
            materials.add(material);
        if (object instanceof THREE.InstancedMesh)
            object.dispose();
    });
    geometries.forEach((geometry) => geometry.dispose());
    materials.forEach((material) => material.dispose());
}
export function mountGardenScene(container, map, onSelect, onProject, onContextLost) {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    renderer.setClearColor("#ebe9de");
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    const canvas = renderer.domElement;
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    canvas.style.display = "block";
    canvas.style.touchAction = "none";
    canvas.style.cursor = "grab";
    canvas.setAttribute("aria-hidden", "true");
    const scene = new THREE.Scene();
    const model = buildGardenModel(map);
    scene.add(model);
    scene.add(new THREE.HemisphereLight("#e9f2ff", "#a39983", 1.63));
    const sun = new THREE.DirectionalLight("#fff0da", 2.76);
    sun.position.set(58, 81, 57);
    sun.target.position.set(9, 0, 27);
    sun.castShadow = true;
    const shadow = sun.shadow;
    const resolution = Math.min(renderer.capabilities.maxTextureSize, 4096);
    shadow.mapSize.set(resolution, resolution);
    shadow.camera.left = -65;
    shadow.camera.right = 65;
    shadow.camera.top = 78;
    shadow.camera.bottom = -78;
    shadow.camera.near = 10;
    shadow.camera.far = 215;
    shadow.bias = -0.00012;
    shadow.normalBias = 0.012;
    shadow.bias = -0.000045;
    shadow.radius = 2;
    scene.add(sun, sun.target);
    const estateBounds = new THREE.Box3().setFromObject(model);
    const gardenBounds = new THREE.Box3();
    const garden = map.regions.find((region) => region.id === "garden" || region.name === "大观园");
    if (garden) {
        for (const point of garden.points) {
            const [x, z] = toScenePoint(point);
            gardenBounds.expandByPoint(new THREE.Vector3(x, 0, z));
            gardenBounds.expandByPoint(new THREE.Vector3(x, 4.3, z));
        }
    }
    else {
        gardenBounds.copy(estateBounds);
    }
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 600);
    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = false;
    controls.enablePan = true;
    controls.screenSpacePanning = true;
    controls.rotateSpeed = 0.62;
    controls.zoomSpeed = 0.87;
    controls.minZoom = 0.72;
    controls.maxZoom = 42;
    controls.minPolarAngle = 0.18;
    controls.maxPolarAngle = Math.PI * 0.46;
    const placePoints = new Map(map.places.map((place) => {
        const [x, z] = toScenePoint(place.point);
        return [
            place.id,
            new THREE.Vector3(x, markerHeights.get(place.id) ?? 1.65, z),
        ];
    }));
    const anchors = [...placePoints].filter(([id]) => markerHeights.has(id));
    const selectable = [];
    model.traverse((object) => {
        if (placePoints.has(object.userData.placeId))
            selectable.push(object);
    });
    const raycaster = new THREE.Raycaster();
    const screen = new THREE.Vector2();
    const projected = new THREE.Vector3();
    const aim = new THREE.Vector3();
    const byScreen = new Map();
    let width = 1;
    let height = 1;
    let fitBounds = gardenBounds;
    let frame = 0;
    let disposed = false;
    let lost = false;
    let transition = null;
    function invalidate() {
        if (!frame && !disposed && !lost)
            frame = window.requestAnimationFrame(draw);
    }
    function draw(now) {
        frame = 0;
        if (disposed || lost)
            return;
        if (transition) {
            const portion = THREE.MathUtils.clamp((now - transition.started) / 525, 0, 1);
            const ease = 1 - (1 - portion) ** 3;
            controls.target.lerpVectors(transition.from, transition.to, ease);
            camera.position
                .copy(controls.target)
                .add(projected.lerpVectors(transition.offset, transition.endOffset, ease));
            camera.zoom = THREE.MathUtils.lerp(transition.zoomFrom, transition.zoomTo, ease);
            camera.updateProjectionMatrix();
            controls.update();
            if (portion >= 1)
                transition = null;
            else
                invalidate();
        }
        renderer.render(scene, camera);
        const next = [];
        byScreen.clear();
        for (const [id, point] of anchors) {
            projected.copy(point).project(camera);
            const x = ((projected.x + 1) * width) / 2;
            const y = ((1 - projected.y) * height) / 2;
            const visible = !(camera.zoom > 5 && id === "xiaoxiang") &&
                projected.z >= -1 &&
                projected.z <= 1 &&
                x > 5 &&
                x < width - 5 &&
                y > 5 &&
                y < height - 5;
            const anchor = { id, x, y, visible };
            byScreen.set(id, anchor);
            next.push(anchor);
        }
        onProject(next);
    }
    function updateFrustum() {
        const ratio = width / height;
        camera.updateMatrixWorld();
        let halfWidth = 1;
        let halfHeight = 1;
        for (const x of [fitBounds.min.x, fitBounds.max.x]) {
            for (const y of [fitBounds.min.y, fitBounds.max.y]) {
                for (const z of [fitBounds.min.z, fitBounds.max.z]) {
                    projected.set(x, y, z).applyMatrix4(camera.matrixWorldInverse);
                    halfWidth = Math.max(halfWidth, Math.abs(projected.x));
                    halfHeight = Math.max(halfHeight, Math.abs(projected.y));
                }
            }
        }
        const vertical = Math.max(halfHeight, halfWidth / ratio) * 1.095;
        camera.left = -vertical * ratio;
        camera.right = vertical * ratio;
        camera.top = vertical;
        camera.bottom = -vertical;
        camera.updateProjectionMatrix();
    }
    function overview(kind = "garden") {
        transition = null;
        fitBounds = kind === "estate" ? estateBounds : gardenBounds;
        fitBounds.getCenter(controls.target);
        camera.position.copy(controls.target);
        if (kind === "estate")
            camera.position.add(new THREE.Vector3(40, 155, 105));
        else
            camera.position.add(new THREE.Vector3(52, 110, 121));
        camera.zoom = 1;
        controls.update();
        updateFrustum();
        invalidate();
    }
    function focus(id) {
        if (id === null) {
            overview();
            return;
        }
        const point = placePoints.get(id);
        if (!point)
            return;
        const next = aim.copy(point).setY(0.75);
        const entrance = location.hash === "#entrance";
        const delta = camera.position.clone().sub(controls.target);
        const close = id === "xiaoxiang";
        if (close) {
            const yard = map.gardenGeometry.footprints.find((p) => p.id === "xiaoxiang-yard");
            if (yard) {
                const pts = yard.points.map(toScenePoint), a = Math.atan2(pts[2][1] - pts[1][1], pts[2][0] - pts[1][0]);
                const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]);
                next.set((Math.min(...xs) + Math.max(...xs)) / 2, 0.43, (Math.min(...zs) + Math.max(...zs)) / 2);
                delta
                    .set(-Math.sin(a), 0.95, Math.cos(a))
                    .normalize()
                    .multiplyScalar(166);
                if (entrance) {
                    next.x += 0.48 * Math.cos(a) + 0.91 * Math.sin(a);
                    next.z += 0.48 * Math.sin(a) - 0.91 * Math.cos(a);
                    delta
                        .set(-0.43, 0.61, -1)
                        .applyAxisAngle(new THREE.Vector3(0, 1, 0), -a)
                        .normalize()
                        .multiplyScalar(166);
                }
            }
        }
        transition = {
            started: window.performance.now(),
            from: controls.target.clone(),
            to: next.clone(),
            offset: camera.position.clone().sub(controls.target),
            endOffset: delta,
            zoomFrom: camera.zoom,
            zoomTo: Math.min(controls.maxZoom, Math.min((camera.right * 2) / (close ? 7.9 : 17), (camera.top * 2) / (close ? (entrance ? 5.1 : 5.6) : 14))),
        };
        invalidate();
    }
    function zoom(factor) {
        if (!(factor > 0) || !Number.isFinite(factor))
            return;
        transition = null;
        camera.zoom = THREE.MathUtils.clamp(camera.zoom * factor, controls.minZoom, controls.maxZoom);
        camera.updateProjectionMatrix();
        invalidate();
    }
    function resize() {
        const nextWidth = Math.max(1, container.clientWidth);
        const nextHeight = Math.max(1, container.clientHeight);
        if (width === nextWidth && height === nextHeight)
            return;
        width = nextWidth;
        height = nextHeight;
        renderer.setSize(width, height, false);
        // Fit the overview relative to its center, even if a user has panned since then.
        const center = fitBounds.getCenter(new THREE.Vector3());
        const offset = camera.position.clone().sub(controls.target);
        camera.position.copy(center).add(offset);
        updateFrustum();
        camera.position.copy(controls.target).add(offset);
        camera.updateMatrixWorld();
        invalidate();
    }
    const activePointers = new Set();
    let tap = null;
    function pointerDown(event) {
        transition = null;
        activePointers.add(event.pointerId);
        tap =
            activePointers.size === 1 && event.button === 0
                ? { id: event.pointerId, x: event.clientX, y: event.clientY }
                : null;
        canvas.style.cursor = "grabbing";
    }
    function pointerMove(event) {
        if (tap?.id === event.pointerId &&
            Math.hypot(tap.x - event.clientX, tap.y - event.clientY) > 7) {
            tap = null;
        }
    }
    function pointerUp(event) {
        activePointers.delete(event.pointerId);
        if (!activePointers.size)
            canvas.style.cursor = "grab";
        const isTap = tap?.id === event.pointerId;
        tap = null;
        if (!isTap || lost)
            return;
        const viewport = canvas.getBoundingClientRect();
        const x = event.clientX - viewport.left;
        const y = event.clientY - viewport.top;
        screen.set((x * 2) / viewport.width - 1, 1 - (y * 2) / viewport.height);
        raycaster.setFromCamera(screen, camera);
        const hit = raycaster.intersectObjects(selectable, true)[0];
        if (hit) {
            let item = hit.object;
            while (item) {
                if (placePoints.has(item.userData.placeId)) {
                    onSelect(item.userData.placeId);
                    return;
                }
                item = item.parent;
            }
        }
        const marker = [...byScreen.values()].find((anchor) => anchor.visible && Math.hypot(anchor.x - x, anchor.y - y) < 14);
        if (marker)
            onSelect(marker.id);
    }
    function pointerCancel(event) {
        activePointers.delete(event.pointerId);
        tap = null;
        if (!activePointers.size)
            canvas.style.cursor = "grab";
    }
    function stopTransition() {
        transition = null;
    }
    function contextLost(event) {
        event.preventDefault();
        if (lost || disposed)
            return;
        lost = true;
        window.cancelAnimationFrame(frame);
        frame = 0;
        onContextLost();
    }
    container.append(canvas);
    controls.addEventListener("change", invalidate);
    controls.addEventListener("start", stopTransition);
    canvas.addEventListener("pointerdown", pointerDown);
    canvas.addEventListener("pointermove", pointerMove);
    canvas.addEventListener("pointerup", pointerUp);
    canvas.addEventListener("pointercancel", pointerCancel);
    canvas.addEventListener("webglcontextlost", contextLost);
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    overview();
    resize();
    return {
        focus,
        overview,
        zoom,
        dispose() {
            if (disposed)
                return;
            disposed = true;
            observer.disconnect();
            window.cancelAnimationFrame(frame);
            controls.removeEventListener("change", invalidate);
            controls.removeEventListener("start", stopTransition);
            controls.dispose();
            canvas.removeEventListener("pointerdown", pointerDown);
            canvas.removeEventListener("pointermove", pointerMove);
            canvas.removeEventListener("pointerup", pointerUp);
            canvas.removeEventListener("pointercancel", pointerCancel);
            canvas.removeEventListener("webglcontextlost", contextLost);
            disposeModel(model);
            shadow.dispose();
            renderer.dispose();
            if (!lost)
                renderer.forceContextLoss();
            canvas.remove();
        },
    };
}
