import * as THREE from 'three';
import { COLORS } from './theme.js';

const texLoader = new THREE.TextureLoader();

const sunTex = texLoader.load('/threeJS/assets/textures/2k_sun.jpg');
const bgTex = texLoader.load('/threeJS/assets/textures/8k_stars_milky_way.jpg');
bgTex.mapping = THREE.EquirectangularReflectionMapping; // obraz owija się wokół sceny jak skybox
bgTex.colorSpace = THREE.SRGBColorSpace;

const saturnRingTex = texLoader.load('/threeJS/assets/textures/2k_saturn_ring_alpha.png');
saturnRingTex.colorSpace = THREE.SRGBColorSpace;

const mercuryTex = texLoader.load('/threeJS/assets/textures/2k_mercury.jpg');
const venusTex = texLoader.load('/threeJS/assets/textures/2k_venus_surface.jpg');
const earthTex = texLoader.load('/threeJS/assets/textures/2k_earth_daymap.jpg');
const marsTex = texLoader.load('/threeJS/assets/textures/2k_mars.jpg');
const jupiterTex = texLoader.load('/threeJS/assets/textures/2k_jupiter.jpg');
const saturnTex = texLoader.load('/threeJS/assets/textures/2k_saturn.jpg');
const uranusTex = texLoader.load('/threeJS/assets/textures/2k_uranus.jpg');
const neptuneTex = texLoader.load('/threeJS/assets/textures/2k_neptune.jpg');

const PLANET_VISUALS = {
  mercury: { radius: 0.45, map: mercuryTex },
  venus:   { radius: 0.65, map: venusTex },
  earth:   { radius: 0.70, map: earthTex },
  mars:    { radius: 0.55, map: marsTex },
  jupiter: { radius: 1.35, map: jupiterTex },
  saturn:  { radius: 1.15, map: saturnTex },
  uranus:  { radius: 0.85, map: uranusTex },
  neptune: { radius: 0.82, map: neptuneTex },
};

const GAUSSIAN_MU = 0.0002959122082855911; // AU^3 / day^2
const DAYS_PER_SECOND_AT_1X = 30;
const MAX_SUBSTEP_DAYS = 0.25; // maks. 6 godzin na podkrok fizyczny

function isValidVec3(v) {
  return (
    v !== null &&
    typeof v === 'object' &&
    Number.isFinite(v.x) &&
    Number.isFinite(v.y) &&
    Number.isFinite(v.z)
  );
}

function jplToThreePosition({ x, y, z }) {
  const rAU = Math.hypot(x, y, z);
  if (!Number.isFinite(rAU) || rAU <= 0) {
    return new THREE.Vector3(0, 0, 0);
  }
  const scaledR = Math.pow(rAU, 0.55) * 6.5;
  const scale = scaledR / rAU;
  return new THREE.Vector3(x * scale, z * scale, -y * scale);
}

function computeGravityAccel(pos) {
  const r2 = pos.x * pos.x + pos.y * pos.y + pos.z * pos.z;
  const r = Math.sqrt(r2);
  if (!Number.isFinite(r) || r < 1e-6) {
    return { ax: 0, ay: 0, az: 0 };
  }
  const factor = -GAUSSIAN_MU / (r2 * r);
  return {
    ax: pos.x * factor,
    ay: pos.y * factor,
    az: pos.z * factor,
  };
}

function createSaturnRing(planetRadius) {
  const inner = planetRadius * 1.25;
  const outer = planetRadius * 2.3;

  const geom = new THREE.RingGeometry(inner, outer, 128, 1);

  const pos = geom.attributes.position;
  const uv = geom.attributes.uv;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    uv.setXY(i, (v.length() - inner) / (outer - inner), 1);
  }

  const ring = new THREE.Mesh(
    geom,
    new THREE.MeshLambertMaterial({
      map: saturnRingTex,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
    })
  );

  // RingGeometry leży w płaszczyźnie XY, więc kładziemy go poziomo i przechylamy o ok. 26.7°
  ring.rotation.x = -Math.PI / 2 + THREE.MathUtils.degToRad(26.7);
  return ring;
}

/**
 * Silnik symulacji, niezależny od Reacta i sieci.
 */
export function createScene(
  container,
  { initialPlanets = [], initialOptions = {}, onDay, onSelect } = {}
) {
  const opts = {
    speed: Number.isFinite(initialOptions.speed) ? initialOptions.speed : 1,
    paused: initialOptions.paused !== undefined ? Boolean(initialOptions.paused) : true,
    wireframe: Boolean(initialOptions.wireframe),
  };

  const scene = new THREE.Scene();
  scene.background = bgTex;

  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 500);
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  container.appendChild(renderer.domElement);

  // Światła
  scene.add(new THREE.AmbientLight(COLORS.blue, 0.05 * Math.PI));
  scene.add(new THREE.PointLight(COLORS.white, 1.4 * Math.PI, 0, 0));

  // Słońce
  const sunGeom = new THREE.SphereGeometry(2, 32, 16);
  sunGeom.computeVertexNormals();
  const star = new THREE.Mesh(
    sunGeom,
    new THREE.MeshBasicMaterial({
      map: sunTex,
      wireframe: opts.wireframe,
    })
  );
  scene.add(star);

  const planetEntries = new Map();

  function syncPosition(entry) {
  entry.mesh.position.copy(jplToThreePosition(entry.posAU));
  entry.ring?.position.copy(entry.mesh.position);
}

  function setPlanets(planetsData = []) {
    if (!Array.isArray(planetsData)) return;

    for (const item of planetsData) {
      if (!item) continue;
      const key = (item.key || item.name || '').toLowerCase();
      if (!key) continue;

      const pos = {
        x: Number(item.position?.x),
        y: Number(item.position?.y),
        z: Number(item.position?.z),
      };
      const vel = {
        x: Number(item.velocity?.vx),
        y: Number(item.velocity?.vy),
        z: Number(item.velocity?.vz),
      };

      if (!isValidVec3(pos) || !isValidVec3(vel)) continue;
      if (pos.x === 0 && pos.y === 0 && pos.z === 0) continue;

      const spec = PLANET_VISUALS[key] || { radius: 0.5, color: COLORS.blue };
      let entry = planetEntries.get(key);

      if (!entry) {
        const geom = new THREE.SphereGeometry(spec.radius, 32, 16);
        geom.computeVertexNormals();

        const mesh = new THREE.Mesh(
          geom,
          new THREE.MeshLambertMaterial({
            map: spec.map,
            wireframe: opts.wireframe,
          })
        );
        mesh.userData.key = key;
        scene.add(mesh);

        const ringRadius = jplToThreePosition(pos).length();
        const orbitPoints = [];
        for (let i = 0; i <= 96; i++) {
          const a = (i / 96) * Math.PI * 2;
          orbitPoints.push(
            new THREE.Vector3(Math.cos(a) * ringRadius, 0, Math.sin(a) * ringRadius)
          );
        }
        const orbitLine = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(orbitPoints),
          new THREE.LineBasicMaterial({
            color: COLORS.white,
            transparent: true,
            opacity: 0.22,
          })
        );
        scene.add(orbitLine);

        let ring = null;
        if (key === 'saturn') {
          ring = createSaturnRing(spec.radius);
          scene.add(ring);
        }

        entry = { mesh, orbitLine, ring, posAU: pos, velAU: vel };
        planetEntries.set(key, entry);
      } else {
        entry.posAU = pos;
        entry.velAU = vel;
      }

      syncPosition(entry);
    }
  }

  // Załaduj planety od razu przy tworzeniu sceny
  if (initialPlanets.length > 0) {
    setPlanets(initialPlanets);
  }

  // Kamera orbitalna
  const cam = { yaw: 0.4, pitch: 0.45, dist: 38 };
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  const canvas = renderer.domElement;
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let downX = 0;
  let downY = 0;

  const pickPlanet = (e) => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;

    ndc.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    raycaster.setFromCamera(ndc, camera);
    const meshes = [...planetEntries.values()].map((entry) => entry.mesh);
    const hit = raycaster.intersectObjects(meshes, false)[0];
    return hit ? hit.object.userData.key : null;
  };

  const onDown = (e) => {
    dragging = true;
    lastX = downX = e.clientX;
    lastY = downY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  };
  const onMove = (e) => {
    if (!dragging) return;
    cam.yaw -= (e.clientX - lastX) * 0.006;
    cam.pitch = Math.max(-1.4, Math.min(1.4, cam.pitch + (e.clientY - lastY) * 0.006));
    lastX = e.clientX;
    lastY = e.clientY;
  };
  const onUp = (e) => {
    dragging = false;
    if (Math.hypot(e.clientX - downX, e.clientY - downY) < 5) {
      onSelect?.(pickPlanet(e));
    }
  };
  const onWheel = (e) => {
    e.preventDefault();
    cam.dist = Math.max(5, Math.min(120, cam.dist * (1 + e.deltaY * 0.001)));
  };

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });

  const resize = () => {
    const w = container.clientWidth || 1;
    const h = container.clientHeight || 1;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  resize();

  const clock = new THREE.Clock();
  let day = 0;
  let sinceTick = 0;
  let raf = 0;

  const stepPhysics = (totalDeltaDays) => {
    if (!Number.isFinite(totalDeltaDays) || totalDeltaDays <= 0) return;

    const subSteps = Math.max(1, Math.ceil(totalDeltaDays / MAX_SUBSTEP_DAYS));
    const h = totalDeltaDays / subSteps;
    const halfH = 0.5 * h;

    for (const entry of planetEntries.values()) {
      const nextPos = { ...entry.posAU };
      const nextVel = { ...entry.velAU };

      for (let s = 0; s < subSteps; s++) {
        // Velocity Verlet (symplektyczny integrator 2. rzędu)
        const a0 = computeGravityAccel(nextPos);

        const halfVx = nextVel.x + a0.ax * halfH;
        const halfVy = nextVel.y + a0.ay * halfH;
        const halfVz = nextVel.z + a0.az * halfH;

        nextPos.x += halfVx * h;
        nextPos.y += halfVy * h;
        nextPos.z += halfVz * h;

        const a1 = computeGravityAccel(nextPos);

        nextVel.x = halfVx + a1.ax * halfH;
        nextVel.y = halfVy + a1.ay * halfH;
        nextVel.z = halfVz + a1.az * halfH;
      }

      if (isValidVec3(nextPos) && isValidVec3(nextVel)) {
        entry.posAU = nextPos;
        entry.velAU = nextVel;
        syncPosition(entry);
      }
    }
  };

  const loop = () => {
    raf = requestAnimationFrame(loop);

    const rawDt = clock.getDelta();
    const dt = Number.isFinite(rawDt) && rawDt > 0 ? Math.min(rawDt, 0.05) : 0;
    const safeSpeed = Number.isFinite(opts.speed) && opts.speed > 0 ? opts.speed : 1;

    if (!opts.paused && planetEntries.size > 0 && dt > 0) {
      const deltaDays = dt * safeSpeed * DAYS_PER_SECOND_AT_1X;
      day += deltaDays;
      star.rotation.y += dt * safeSpeed * 0.2;

      stepPhysics(deltaDays);

      for (const entry of planetEntries.values()) {
        entry.mesh.rotation.y += dt * 0.8;
      }
    }

    camera.position.set(
      Math.sin(cam.yaw) * Math.cos(cam.pitch) * cam.dist,
      Math.sin(cam.pitch) * cam.dist,
      Math.cos(cam.yaw) * Math.cos(cam.pitch) * cam.dist
    );
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);

    sinceTick += dt;
    if (sinceTick > 0.25) {
      sinceTick = 0;
      onDay?.(Math.floor(day));
    }
  };
  loop();

  return {
    setOptions(next = {}) {
      if (typeof next.speed === 'number' && Number.isFinite(next.speed)) {
        opts.speed = next.speed;
      }
      if (typeof next.paused === 'boolean') {
        opts.paused = next.paused;
        // Wyzeruj deltę zegara przy wznowieniu, żeby uniknąć skoku czasu
        if (!opts.paused) {
          clock.getDelta();
        }
      }
      if (typeof next.wireframe === 'boolean') {
        opts.wireframe = next.wireframe;
      }

      star.material.wireframe = opts.wireframe;
      for (const entry of planetEntries.values()) {
        entry.mesh.material.wireframe = opts.wireframe;
        if (entry.ring) entry.ring.material.wireframe = opts.wireframe;
      }
    },
    setPlanets,
    dispose() {
      cancelAnimationFrame(raf);
      observer.disconnect();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('wheel', onWheel);
      scene.traverse((o) => {
        o.geometry?.dispose();
        o.material?.dispose();
      });
      renderer.dispose();
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    },
  };
}