import * as THREE from 'three';
import { ProceduralTextureBundle } from './proceduralTextures';

export const EARTH_RADIUS = 5.0;
export const ORBIT_RADIUS = 6.35; // Visually scaled LEO (540 km altitude equivalent)

/**
 * Convert geographic (latDeg, lonDeg) to a 3D point on the Earth sphere.
 * Matches Three.js SphereGeometry equirectangular UV mapping (u=0 -> lon=-180, v=0.5 -> lat=0).
 */
export function latLonToVector3(latDeg: number, lonDeg: number, radius: number): THREE.Vector3 {
  const phi = THREE.MathUtils.degToRad(90 - latDeg);
  const theta = THREE.MathUtils.degToRad(lonDeg + 180);
  const x = -radius * Math.sin(phi) * Math.cos(theta);
  const z = radius * Math.sin(phi) * Math.sin(theta);
  const y = radius * Math.cos(phi);
  return new THREE.Vector3(x, y, z);
}

/**
 * Composite procedural Earth-Observation satellite: Meghna-Sat 1
 * Built from 12+ distinct parts with varied PBR roughness/metalness.
 */
export function buildMeghnaSat(textures: ProceduralTextureBundle): {
  group: THREE.Group;
  thrusterPlume: THREE.Mesh;
} {
  const group = new THREE.Group();
  group.name = 'MeghnaSat1';

  const goldMliMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    metalness: 0.9,
    roughness: 0.28,
    bumpMap: textures.goldFoilBump,
    bumpScale: 0.015,
  });

  const busFrameMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.85,
    roughness: 0.36,
  });

  const darkCarbonMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.25,
    roughness: 0.72,
  });

  const opticsLensMat = new THREE.MeshPhysicalMaterial({
    color: 0x06b6d4,
    metalness: 0.1,
    roughness: 0.08,
    clearcoat: 1.0,
    emissive: 0x083344,
    emissiveIntensity: 0.8,
  });

  const solarMat = new THREE.MeshStandardMaterial({
    map: textures.solarPanelAlbedo,
    metalness: 0.65,
    roughness: 0.22,
  });

  // 1. Primary octagonal spacecraft bus wrapped in gold MLI foil
  const busGeo = new THREE.CylinderGeometry(0.14, 0.15, 0.24, 8);
  const bus = new THREE.Mesh(busGeo, goldMliMat);
  group.add(bus);

  // 2. Top & bottom structural adapter rings
  const ringGeo = new THREE.CylinderGeometry(0.155, 0.155, 0.025, 16);
  const topRing = new THREE.Mesh(ringGeo, busFrameMat);
  topRing.position.y = 0.12;
  group.add(topRing);
  const botRing = new THREE.Mesh(ringGeo, busFrameMat);
  botRing.position.y = -0.12;
  group.add(botRing);

  // 3. Earth-observation optical imaging barrel (nadir-pointing along -Y local)
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 0.14, 16), darkCarbonMat);
  barrel.position.y = -0.19;
  group.add(barrel);

  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.02, 16), opticsLensMat);
  lens.position.y = -0.255;
  group.add(lens);

  // 4. Dual articulated solar array wings + truss booms
  const boomGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.16, 8);
  boomGeo.rotateZ(Math.PI / 2);
  const panelGeo = new THREE.BoxGeometry(0.46, 0.012, 0.18);

  [-1, 1].forEach((side) => {
    const boom = new THREE.Mesh(boomGeo, busFrameMat);
    boom.position.x = side * 0.21;
    group.add(boom);

    const wing = new THREE.Mesh(panelGeo, solarMat);
    wing.position.x = side * 0.51;
    wing.rotation.x = 0.25;
    group.add(wing);

    // Wing tip cyan nav accent strip
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(0.02, 0.018, 0.18),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee })
    );
    strip.position.x = side * 0.745;
    strip.rotation.x = 0.25;
    group.add(strip);
  });

  // 5. High-gain S-Band dish antenna (mounted on top deck)
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.11, 8), busFrameMat);
  mast.position.set(0.05, 0.18, 0.04);
  group.add(mast);

  const dishPoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.04, 0.01),
    new THREE.Vector2(0.075, 0.032),
    new THREE.Vector2(0.09, 0.05),
  ];
  const dishGeo = new THREE.LatheGeometry(dishPoints, 16);
  const dish = new THREE.Mesh(dishGeo, new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.4, roughness: 0.42, side: THREE.DoubleSide }));
  dish.position.set(0.05, 0.23, 0.04);
  dish.rotation.x = 0.65;
  group.add(dish);

  // 6. Star tracker optical baffles
  [-0.08, 0.08].forEach((zOff) => {
    const tracker = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.06, 8), darkCarbonMat);
    tracker.position.set(-0.07, 0.15, zOff);
    tracker.rotation.z = 0.55;
    group.add(tracker);
  });

  // 7. Rear ΔV hydrazine thruster nozzle (+Z aft) & dynamic burn plume
  const nozzleGeo = new THREE.CylinderGeometry(0.018, 0.042, 0.09, 12);
  nozzleGeo.rotateX(Math.PI / 2);
  const nozzle = new THREE.Mesh(nozzleGeo, darkCarbonMat);
  nozzle.position.set(0, 0, -0.175);
  group.add(nozzle);

  const plumeGeo = new THREE.ConeGeometry(0.075, 0.42, 12, 1, true);
  plumeGeo.rotateX(-Math.PI / 2);
  const plumeMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const thrusterPlume = new THREE.Mesh(plumeGeo, plumeMat);
  thrusterPlume.position.set(0, 0, -0.41);
  thrusterPlume.visible = false;
  group.add(thrusterPlume);

  // Slight scale up so it reads crisp and heroic against Earth curvature
  group.scale.setScalar(0.82);

  return { group, thrusterPlume };
}

/**
 * Composite procedural SL-16 DEB dead rocket fragment (~0.4 m tumbling debris).
 */
export function buildDebrisFragment(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'SL16Debris';

  const scorchedAlloyMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    metalness: 0.78,
    roughness: 0.52,
    side: THREE.DoubleSide,
  });

  const tornMetalMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    metalness: 0.85,
    roughness: 0.34,
  });

  const carbonCharMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.2,
    roughness: 0.86,
  });

  // 1. Curved torn fuselage hull section
  const hullArc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.14, 0.24, 10, 1, true, 0, Math.PI * 1.15),
    scorchedAlloyMat
  );
  hullArc.rotation.z = 0.6;
  group.add(hullArc);

  // 2. Internal twisted structural ribs
  for (let i = -1; i <= 1; i++) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.26, 0.04), tornMetalMat);
    rib.position.set(0.04 * i, 0, 0.11);
    rib.rotation.z = 0.45 + i * 0.25;
    group.add(rib);
  }

  // 3. Torn flange plate
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 0.16), carbonCharMat);
  plate.position.set(-0.04, 0.07, 0.02);
  plate.rotation.set(0.3, 0.5, -0.4);
  group.add(plate);

  // 4. Crimson radar-track wireframe cage so debris reads immediately at wide zoom
  const cage = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.28, 0),
    new THREE.MeshBasicMaterial({
      color: 0xef4444,
      wireframe: true,
      transparent: true,
      opacity: 0.65,
    })
  );
  group.add(cage);

  group.scale.setScalar(0.9);
  return group;
}

/**
 * Atmospheric Fresnel limb glow shader around Earth
 */
export function buildAtmosphereGlow(radius: number): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      glowColor: { value: new THREE.Color(0x0ea5e9) },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPosition.xyz;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 glowColor;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        float rim = 1.0 - max(0.0, dot(vNormal, normalize(vViewPos)));
        float intensity = pow(rim, 3.2) * 0.72;
        gl_FragColor = vec4(glowColor, intensity);
      }
    `,
    side: THREE.FrontSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });

  return new THREE.Mesh(new THREE.SphereGeometry(radius, 64, 48), mat);
}

/**
 * Translucent position uncertainty bubble (covariance sphere + wireframe rings)
 */
export function buildUncertaintyBubble(colorHex: number): THREE.Group {
  const group = new THREE.Group();

  const shell = new THREE.Mesh(
    new THREE.SphereGeometry(1, 28, 20),
    new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  group.add(shell);

  const wire = new THREE.Mesh(
    new THREE.SphereGeometry(1.005, 16, 12),
    new THREE.MeshBasicMaterial({
      color: colorHex,
      wireframe: true,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
    })
  );
  group.add(wire);

  return group;
}

/**
 * Helper to create a glowing orbital ground-swath beam from Meghna-Sat 1 toward Earth's surface.
 */
export function buildNadirScanCone(): THREE.Mesh {
  const geo = new THREE.ConeGeometry(0.42, 1.32, 24, 1, true);
  geo.translate(0, -0.66, 0);
  const mat = new THREE.MeshBasicMaterial({
    color: 0x06b6d4,
    transparent: true,
    opacity: 0.14,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  return new THREE.Mesh(geo, mat);
}
