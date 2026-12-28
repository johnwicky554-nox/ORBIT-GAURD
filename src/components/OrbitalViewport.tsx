import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Play,
  Pause,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  Eye,
  Compass,
  ShieldAlert,
  Navigation,
} from 'lucide-react';
import { CdmScenario } from '../data/cdmData';
import { DecisionEvaluation, StrategyMode, formatScientificPc } from '../engine/decisionEngine';
import { createProceduralTextures } from '../three/proceduralTextures';
import {
  EARTH_RADIUS,
  ORBIT_RADIUS,
  buildAtmosphereGlow,
  buildDebrisFragment,
  buildMeghnaSat,
  buildNadirScanCone,
  buildUncertaintyBubble,
  latLonToVector3,
} from '../three/spaceModels';

export type CameraPreset = 'overview' | 'conjunction' | 'satellite' | 'bangladesh';

interface OrbitalViewportProps {
  scenario: CdmScenario;
  evaluation: DecisionEvaluation;
  activeStrategy: StrategyMode;
  simHours: number;
  setSimHours: React.Dispatch<React.SetStateAction<number>>;
  isPlaying: boolean;
  setIsPlaying: React.Dispatch<React.SetStateAction<boolean>>;
  simSpeed: number;
  setSimSpeed: React.Dispatch<React.SetStateAction<number>>;
  customBurnActive: boolean;
  onQuickJump: (hours: number) => void;
}

// Pre-allocated math helpers outside render loop (zero GC churn)
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecC = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _targetCamPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _dummyMatrix = new THREE.Object3D();

const CONJUNCTION_LAT = 20.5;
const CONJUNCTION_LON = 90.5; // Bay of Bengal / Southern Bangladesh region

// Build an orbital ring curve passing exactly through a given anchor unit direction and normal
function buildOrbitBasis(anchorDir: THREE.Vector3, inclinationRad: number) {
  const u = anchorDir.clone().normalize();
  const ref = Math.abs(u.y) < 0.9 ? _up : new THREE.Vector3(1, 0, 0);
  const east = new THREE.Vector3().crossVectors(ref, u).normalize();
  const north = new THREE.Vector3().crossVectors(u, east).normalize();
  const v = new THREE.Vector3()
    .addScaledVector(east, Math.cos(inclinationRad))
    .addScaledVector(north, Math.sin(inclinationRad))
    .normalize();
  return { u, v };
}

function sampleOrbitPoint(
  basis: { u: THREE.Vector3; v: THREE.Vector3 },
  angleRad: number,
  radius: number,
  out: THREE.Vector3
) {
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  out.set(
    (basis.u.x * c + basis.v.x * s) * radius,
    (basis.u.y * c + basis.v.y * s) * radius,
    (basis.u.z * c + basis.v.z * s) * radius
  );
  return out;
}

function createOrbitLineGeometry(
  basis: { u: THREE.Vector3; v: THREE.Vector3 },
  radius: number,
  segments = 160,
  radialOffset?: (angle: number) => number
) {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const r = radius + (radialOffset ? radialOffset(a) : 0);
    const p = new THREE.Vector3();
    sampleOrbitPoint(basis, a, r, p);
    pts.push(p);
  }
  return new THREE.BufferGeometry().setFromPoints(pts);
}

export const OrbitalViewport: React.FC<OrbitalViewportProps> = ({
  scenario,
  evaluation,
  activeStrategy,
  simHours,
  setSimHours,
  isPlaying,
  setIsPlaying,
  simSpeed,
  setSimSpeed,
  customBurnActive,
  onQuickJump,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('overview');
  const [showBubbles, setShowBubbles] = useState(true);
  const [showEscapePath, setShowEscapePath] = useState(true);
  const [controlsCollapsed, setControlsCollapsed] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  // Latest React state mirrored in refs so the Three.js loop never recreates the scene
  const stateRef = useRef({
    scenario,
    evaluation,
    activeStrategy,
    simHours,
    isPlaying,
    simSpeed,
    cameraPreset,
    showBubbles,
    showEscapePath,
    customBurnActive,
    transitionActive: false,
  });

  useEffect(() => {
    stateRef.current.scenario = scenario;
    stateRef.current.evaluation = evaluation;
    stateRef.current.activeStrategy = activeStrategy;
    stateRef.current.simHours = simHours;
    stateRef.current.isPlaying = isPlaying;
    stateRef.current.simSpeed = simSpeed;
    stateRef.current.showBubbles = showBubbles;
    stateRef.current.showEscapePath = showEscapePath;
    stateRef.current.customBurnActive = customBurnActive;
  }, [
    scenario,
    evaluation,
    activeStrategy,
    simHours,
    isPlaying,
    simSpeed,
    showBubbles,
    showEscapePath,
    customBurnActive,
  ]);

  const setPreset = (preset: CameraPreset) => {
    setCameraPreset(preset);
    stateRef.current.cameraPreset = preset;
    stateRef.current.transitionActive = true;
  };

  // Keyboard shortcut 'H' to toggle dock collapse, 'Space' to pause/play
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key.toLowerCase() === 'h') {
        setControlsCollapsed((prev) => !prev);
      } else if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setIsPlaying]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Detect software WebGL strictly from renderer string (Three.js skill guideline)
    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('WebGL is unavailable on this browser. All simulation telemetry remains active below.');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const onContextLost = (event: Event) => {
      event.preventDefault();
      setWebglError('3D graphics context was interrupted. Waiting to restore...');
    };
    const onContextRestored = () => {
      setWebglError(null);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x05080f);
    scene.fog = new THREE.FogExp2(0x05080f, 0.011);

    // Mandatory procedural studio environment map for PBR reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      42,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      200
    );

    const anchorUnit = latLonToVector3(CONJUNCTION_LAT, CONJUNCTION_LON, 1).normalize();
    const initialCamDir = anchorUnit.clone().multiplyScalar(15.2).add(new THREE.Vector3(-4.5, 4.2, 6.2));
    camera.position.copy(initialCamDir);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 2.0;
    controls.maxDistance = 30.0;
    controls.enablePan = false;
    controls.target.copy(anchorUnit.clone().multiplyScalar(2.8));
    controls.update();

    controls.addEventListener('start', () => {
      stateRef.current.transitionActive = false;
    });

    // Balanced 3-point warm/cool aerospace lighting rig
    const sunKey = new THREE.DirectionalLight(0xfff4e0, 2.7);
    sunKey.position.copy(anchorUnit.clone().multiplyScalar(18).add(new THREE.Vector3(12, 8, -5)));
    sunKey.castShadow = !isSoftwareGl;
    scene.add(sunKey);

    const hemiFill = new THREE.HemisphereLight(0x38bdf8, 0x0f172a, 0.95);
    scene.add(hemiFill);

    const rimLight = new THREE.DirectionalLight(0x06b6d4, 1.35);
    rimLight.position.copy(anchorUnit.clone().multiplyScalar(-15).add(new THREE.Vector3(-6, 10, 6)));
    scene.add(rimLight);

    // Procedural PBR textures
    const textures = createProceduralTextures(renderer.capabilities.getMaxAnisotropy());

    // Earth Assembly
    const earthGroup = new THREE.Group();
    const earthGeo = new THREE.SphereGeometry(EARTH_RADIUS, 64, 48);
    const earthMat = new THREE.MeshStandardMaterial({
      map: textures.earthAlbedo,
      roughnessMap: textures.earthRoughness,
      roughness: 1.0,
      metalness: 0.08,
      emissiveMap: textures.earthEmissive,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.9,
    });
    const earthMesh = new THREE.Mesh(earthGeo, earthMat);
    earthGroup.add(earthMesh);

    const cloudGeo = new THREE.SphereGeometry(EARTH_RADIUS + 0.045, 48, 36);
    const cloudMat = new THREE.MeshStandardMaterial({
      map: textures.earthClouds,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    const cloudsMesh = new THREE.Mesh(cloudGeo, cloudMat);
    earthGroup.add(cloudsMesh);

    const atmoMesh = buildAtmosphereGlow(EARTH_RADIUS + 0.34);
    earthGroup.add(atmoMesh);

    // Southern Bangladesh surface marker ring & pin
    const bdPos = latLonToVector3(22.3, 90.5, EARTH_RADIUS + 0.06);
    const bdMarker = new THREE.Group();
    bdMarker.position.copy(bdPos);
    bdMarker.lookAt(bdPos.clone().multiplyScalar(2));
    const bdRing = new THREE.Mesh(
      new THREE.RingGeometry(0.18, 0.23, 32),
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
      })
    );
    bdMarker.add(bdRing);
    const bdRingOuter = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.35, 32),
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.38,
        side: THREE.DoubleSide,
      })
    );
    bdMarker.add(bdRingOuter);
    earthGroup.add(bdMarker);

    scene.add(earthGroup);

    // Starfield using Points (crisp, zero GC)
    const starCount = 1200;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 45 + Math.random() * 65;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPositions[i * 3 + 1] = r * Math.cos(phi);
      starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xcbd5e1,
      size: 0.16,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.85,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // Instanced background LEO catalog debris shell (subtle ambient orbital traffic)
    const catalogCount = 70;
    const catalogGeo = new THREE.TetrahedronGeometry(0.032, 0);
    const catalogMat = new THREE.MeshBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.55 });
    const catalogMesh = new THREE.InstancedMesh(catalogGeo, catalogMat, catalogCount);
    catalogMesh.frustumCulled = false;
    const catalogOrbits = Array.from({ length: catalogCount }, (_, i) => ({
      radius: ORBIT_RADIUS - 0.55 + ((i * 37) % 100) / 85,
      inclination: ((i * 53) % 180) * (Math.PI / 180),
      phase: (i * 1.71) % (Math.PI * 2),
      speed: 0.08 + ((i * 19) % 100) / 700,
    }));
    scene.add(catalogMesh);

    // Orbital Bases crossing over the Bay of Bengal / Bangladesh region
    const satBasis = buildOrbitBasis(anchorUnit, THREE.MathUtils.degToRad(68)); // Sun-synchronous-like EO pass
    const debBasis = buildOrbitBasis(anchorUnit, THREE.MathUtils.degToRad(-24)); // Intersecting debris orbit

    // Orbital Path Lines
    const satOrbitLine = new THREE.Line(
      createOrbitLineGeometry(satBasis, ORBIT_RADIUS),
      new THREE.LineBasicMaterial({ color: 0x06b6d4, transparent: true, opacity: 0.58 })
    );
    scene.add(satOrbitLine);

    const debOrbitLine = new THREE.Line(
      createOrbitLineGeometry(debBasis, ORBIT_RADIUS),
      new THREE.LineBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.55 })
    );
    scene.add(debOrbitLine);

    // Escape (Post-ΔV Burn) alternate orbit curve — gently raised ahead/above conjunction point
    const escapeOrbitLine = new THREE.Line(
      createOrbitLineGeometry(satBasis, ORBIT_RADIUS, 160, (angle) => {
        const bell = Math.exp(-Math.pow(Math.sin(angle * 0.5), 2) * 3.5);
        return 0.42 * bell;
      }),
      new THREE.LineBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.85 })
    );
    scene.add(escapeOrbitLine);

    // Conjunction Point Anchor Marker & Miss-Distance Caliper Line
    const conjunctionPos = sampleOrbitPoint(satBasis, 0, ORBIT_RADIUS, new THREE.Vector3());
    const conjunctionMarker = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.085, 0),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, wireframe: true })
    );
    conjunctionMarker.position.copy(conjunctionPos);
    scene.add(conjunctionMarker);

    const conjunctionBubble = buildUncertaintyBubble(0xf59e0b);
    conjunctionBubble.position.copy(conjunctionPos);
    scene.add(conjunctionBubble);

    const caliperGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(),
    ]);
    const caliperMat = new THREE.LineBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.9 });
    const caliperLine = new THREE.Line(caliperGeo, caliperMat);
    scene.add(caliperLine);

    // Hero Composite Models
    const { group: satGroup, thrusterPlume } = buildMeghnaSat(textures);
    scene.add(satGroup);

    const nadirCone = buildNadirScanCone();
    satGroup.add(nadirCone);

    const satBubble = buildUncertaintyBubble(0x06b6d4);
    scene.add(satBubble);

    const debGroup = buildDebrisFragment();
    scene.add(debGroup);

    const debBubble = buildUncertaintyBubble(0xef4444);
    scene.add(debBubble);

    // Pre-warm shaders on GPU devices
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // ResizeObserver for crisp layout integrity
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    // Smooth software-WebGL pacing helper (strictly per Three.js skill)
    let disposed = false;
    let frameId = 0;
    let lastTimeMs = performance.now();
    let visualAccum = 0;

    let currentBubbleRadius = 0.55;
    let currentEscapeVisual = 0;
    let simHourAccum = stateRef.current.simHours;
    let lastReactSyncMs = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;

      const nowMs = performance.now();
      const dt = Math.min(0.08, Math.max(0.001, (nowMs - lastTimeMs) / 1000));
      lastTimeMs = nowMs;
      visualAccum += dt;

      const st = stateRef.current;
      const sc = st.scenario;
      const ev = st.evaluation;

      // Advance simulation hours smoothly when playing
      if (st.isPlaying) {
        // Sync if user scrubbed slider externally
        if (Math.abs(simHourAccum - st.simHours) > 0.25) {
          simHourAccum = st.simHours;
        }
        // Scaled so 1x feels alive (1 real sec ≈ 0.35 sim hours at 1x, faster at 4x/12x)
        simHourAccum += dt * 0.35 * st.simSpeed;
        if (simHourAccum >= sc.tcaHours) {
          simHourAccum = 0; // loop smoothly for continuous watching
        }
        if (nowMs - lastReactSyncMs > 120) {
          lastReactSyncMs = nowMs;
          setSimHours(Number(simHourAccum.toFixed(2)));
        }
      } else {
        simHourAccum = st.simHours;
      }

      // Compute orbital phase angle relative to TCA (angle = 0 means right over conjunction zone)
      const hoursFromTca = simHourAccum - sc.tcaHours; // -26 to 0
      const satAngle = hoursFromTca * 0.145;
      const debAngle = hoursFromTca * -0.178;

      // Smoothly damp uncertainty bubble scale (shrinks dramatically after T+5h radar update!)
      const targetBubbleRadius = THREE.MathUtils.clamp(ev.effectiveUncertaintyM / 1180, 0.12, 0.75);
      currentBubbleRadius = THREE.MathUtils.damp(currentBubbleRadius, targetBubbleRadius, 5, dt);

      // Smoothly damp escape orbit radial boost when ΔV burn is active/previewed
      const targetEscape =
        st.activeStrategy === 'burn-now' || st.customBurnActive || ev.isBurnExecuted
          ? THREE.MathUtils.clamp(0.18 + (sc.plannedDeltaVMs || 0.4) * 0.48, 0.18, 0.65)
          : 0;
      currentEscapeVisual = THREE.MathUtils.damp(currentEscapeVisual, targetEscape, 5, dt);

      // Satellite radial offset at current phase if burn active
      const burnBell = Math.exp(-Math.pow(Math.sin(satAngle * 0.5), 2) * 3.5);
      const baseMissOffset = THREE.MathUtils.clamp(sc.missDistanceM / 4500, 0.04, 0.22);
      const satRadius = ORBIT_RADIUS + baseMissOffset + currentEscapeVisual * burnBell;

      // Position Meghna-Sat 1 & orient nadir camera toward Earth center
      sampleOrbitPoint(satBasis, satAngle, satRadius, _vecA);
      satGroup.position.copy(_vecA);
      sampleOrbitPoint(satBasis, satAngle + 0.03, satRadius, _vecB);
      satGroup.lookAt(_vecB);

      // Nadir scan cone glows prominently around Southern Bangladesh flood-mapping pass (18h ± 2.5h)
      const floodProximity = Math.abs(simHourAccum - sc.scheduledTaskHours);
      const isFloodMappingNow = floodProximity < 2.5;
      nadirCone.visible = isFloodMappingNow || st.cameraPreset === 'bangladesh';
      (nadirCone.material as THREE.MeshBasicMaterial).opacity = isFloodMappingNow
        ? 0.22 + Math.sin(visualAccum * 4) * 0.05
        : 0.12;

      // Thruster plume fires near planned burn window or when previewing burn-now
      const nearBurnWindow = Math.abs(simHourAccum - sc.burnPlannedAtHours) < 1.25;
      const showPlume =
        (st.activeStrategy === 'burn-now' || st.customBurnActive) &&
        sc.plannedDeltaVMs > 0 &&
        (nearBurnWindow || st.activeStrategy === 'burn-now');
      thrusterPlume.visible = showPlume;
      if (showPlume) {
        const flicker = 0.85 + Math.sin(visualAccum * 26) * 0.18;
        thrusterPlume.scale.set(1, 1, flicker);
      }

      // Position SL-16 DEB tumbling fragment
      sampleOrbitPoint(debBasis, debAngle, ORBIT_RADIUS, _vecC);
      debGroup.position.copy(_vecC);
      debGroup.rotation.x += dt * 1.1;
      debGroup.rotation.y += dt * 0.75;

      // Update Uncertainty Bubbles
      const bubblesVisible = st.showBubbles;
      satBubble.visible = bubblesVisible;
      debBubble.visible = bubblesVisible;
      conjunctionBubble.visible = bubblesVisible;

      if (bubblesVisible) {
        satBubble.position.copy(_vecA);
        satBubble.scale.setScalar(currentBubbleRadius * 0.58);
        debBubble.position.copy(_vecC);
        debBubble.scale.setScalar(currentBubbleRadius * 0.58);
        conjunctionBubble.scale.setScalar(currentBubbleRadius);

        const bubbleColor = ev.uncertaintyOverlaps
          ? ev.riskAccent === 'red'
            ? 0xef4444
            : 0xf59e0b
          : 0x10b981;
        conjunctionBubble.children.forEach((child) => {
          ((child as THREE.Mesh).material as THREE.MeshBasicMaterial).color.setHex(bubbleColor);
        });
      }

      // Escape orbit line toggle
      escapeOrbitLine.visible = st.showEscapePath && (targetEscape > 0.01 || ev.recommendedStrategy !== 'no-burn');
      (escapeOrbitLine.material as THREE.LineBasicMaterial).opacity =
        targetEscape > 0.01 ? 0.92 : 0.34;

      // Miss-distance caliper line connecting satellite & debris near conjunction
      const sepDist = _vecA.distanceTo(_vecC);
      caliperLine.visible = sepDist < 4.5;
      if (caliperLine.visible) {
        const posAttr = caliperGeo.attributes.position as THREE.BufferAttribute;
        posAttr.setXYZ(0, _vecA.x, _vecA.y, _vecA.z);
        posAttr.setXYZ(1, _vecC.x, _vecC.y, _vecC.z);
        posAttr.needsUpdate = true;
        caliperMat.color.setHex(targetEscape > 0.05 ? 0x10b981 : ev.uncertaintyOverlaps ? 0xf59e0b : 0x22d3ee);
      }

      // Slow cloud drift & subtle rotation of conjunction reticle
      cloudsMesh.rotation.y += dt * 0.008;
      conjunctionMarker.rotation.y += dt * 0.8;

      // Animate instanced LEO background debris catalog
      for (let i = 0; i < catalogCount; i++) {
        const o = catalogOrbits[i];
        const ang = o.phase + visualAccum * o.speed;
        const x = Math.cos(ang) * o.radius;
        const y = Math.sin(ang) * Math.sin(o.inclination) * o.radius;
        const z = Math.sin(ang) * Math.cos(o.inclination) * o.radius;
        _dummyMatrix.position.set(x, y, z);
        _dummyMatrix.rotation.set(ang, ang * 0.7, 0);
        _dummyMatrix.scale.setScalar(1);
        _dummyMatrix.updateMatrix();
        catalogMesh.setMatrixAt(i, _dummyMatrix.matrix);
      }
      catalogMesh.instanceMatrix.needsUpdate = true;

      // Smooth damped camera preset transitions
      if (st.transitionActive) {
        if (st.cameraPreset === 'overview') {
          _targetCamPos.copy(anchorUnit).multiplyScalar(15.2).add(_vecB.set(-4.5, 4.2, 6.2));
          _targetLook.copy(anchorUnit).multiplyScalar(2.6);
        } else if (st.cameraPreset === 'conjunction') {
          _targetCamPos.copy(conjunctionPos).multiplyScalar(1.36).add(_vecB.set(1.2, 0.9, 1.4));
          _targetLook.copy(conjunctionPos);
        } else if (st.cameraPreset === 'satellite') {
          _targetCamPos.copy(_vecA).multiplyScalar(1.18).add(_vecB.set(0.95, 0.55, 0.95));
          _targetLook.copy(_vecA);
        } else if (st.cameraPreset === 'bangladesh') {
          _targetCamPos.copy(bdPos).multiplyScalar(1.88).add(_vecB.set(-0.6, 0.7, 0.8));
          _targetLook.copy(bdPos).multiplyScalar(0.92);
        }

        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, 4.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, 4.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, 4.5, dt);

        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, 5.5, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, 5.5, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, 5.5, dt);

        if (
          camera.position.distanceTo(_targetCamPos) < 0.08 &&
          st.cameraPreset !== 'satellite'
        ) {
          st.transitionActive = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      textures.dispose();
      envRT.dispose();
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).geometry) {
          (obj as THREE.Mesh).geometry.dispose();
        }
        const mat = (obj as THREE.Mesh).material;
        if (Array.isArray(mat)) {
          mat.forEach((m) => m.dispose());
        } else if (mat) {
          mat.dispose();
        }
      });
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const milestonePins = [
    { hour: 0, label: 'CDM', pct: 0 },
    {
      hour: scenario.nextRadarUpdateHours,
      label: `Radar ${scenario.nextRadarUpdateHours}h`,
      pct: (scenario.nextRadarUpdateHours / scenario.tcaHours) * 100,
    },
    {
      hour: evaluation.burnUploadDeadlineHours,
      label: `Cutoff ${evaluation.burnUploadDeadlineHours}h`,
      pct: (evaluation.burnUploadDeadlineHours / scenario.tcaHours) * 100,
    },
    {
      hour: scenario.scheduledTaskHours,
      label: `BD Pass ${scenario.scheduledTaskHours}h`,
      pct: (scenario.scheduledTaskHours / scenario.tcaHours) * 100,
    },
    { hour: scenario.tcaHours, label: `TCA ${scenario.tcaHours}h`, pct: 100 },
  ];

  return (
    <section
      aria-label="Interactive 3D orbital conjunction viewport"
      className="relative w-full h-[76vh] min-h-[540px] max-h-[820px] bg-[#05080f] border-b border-[#1e293b] overflow-hidden select-none"
    >
      {/* Isolated WebGL mount container */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {webglError && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#07090e] p-6 z-20">
          <div className="max-w-md text-center border border-[#1e293b] bg-[#0e131d] p-6 rounded-lg">
            <ShieldAlert className="w-8 h-8 text-amber-400 mx-auto mb-3" />
            <p className="text-sm text-slate-300">{webglError}</p>
          </div>
        </div>
      )}

      {/* Minimal Top-Left Spec Caption (solid dark surface — zero backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute top-4 left-4 z-10 max-w-sm">
        <div className="bg-[#090d16]/90 border border-[#1e293b] rounded-md px-3.5 py-2.5">
          <div className="flex items-center gap-2 text-xs text-slate-400 font-mono">
            <span>{scenario.cdmId}</span>
            <span aria-hidden="true">·</span>
            <span>LEO {scenario.altitudeKm} km</span>
            <span aria-hidden="true">·</span>
            <span>{scenario.orbitalSpeedKmS} km/s</span>
          </div>
          <div className="mt-1 flex items-baseline gap-2.5">
            <span className="text-sm font-semibold text-white">
              {scenario.satelliteName} vs {scenario.debrisName}
            </span>
          </div>
          <div className="mt-1.5 flex items-center gap-3 text-xs font-mono tabular-nums">
            <span className="text-cyan-400">
              Miss {evaluation.effectiveMissM.toLocaleString('en-US')} m
            </span>
            <span className="text-amber-400">±{evaluation.effectiveUncertaintyM} m</span>
            <span
              className={
                evaluation.riskAccent === 'emerald'
                  ? 'text-emerald-400'
                  : evaluation.riskAccent === 'amber'
                    ? 'text-amber-400'
                    : 'text-red-400'
              }
            >
              Pc {formatScientificPc(evaluation.currentPc)}
            </span>
          </div>
        </div>
      </div>

      {/* Minimal Top-Right Color Key Legend (clean static text, non-obstructive) */}
      <div className="pointer-events-none absolute top-4 right-4 z-10 hidden sm:block">
        <div className="bg-[#090d16]/90 border border-[#1e293b] rounded-md px-3 py-2 text-[11px] font-mono text-slate-300 space-y-1">
          <div className="flex items-center gap-2">
            <span className="w-3 h-0.5 bg-cyan-400 inline-block" />
            <span>{scenario.satelliteName} orbit</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3 h-0.5 bg-red-500 inline-block" />
            <span>{scenario.debrisName} path</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3 h-0.5 bg-emerald-400 inline-block" />
            <span>Escape ΔV trajectory</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-3 h-0.5 bg-amber-400 inline-block" />
            <span>Uncertainty bubble (±m)</span>
          </div>
        </div>
      </div>

      {/* Unified Collapsible Bottom Control Dock (Zero Center Occlusion) */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 w-[min(960px,95vw)] flex flex-col items-center">
        <button
          type="button"
          onClick={() => setControlsCollapsed((prev) => !prev)}
          className="mb-1.5 inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-medium text-slate-300 bg-[#0e131d]/95 border border-[#1e293b] rounded-t-md hover:text-white hover:border-cyan-500/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          aria-expanded={!controlsCollapsed}
        >
          {controlsCollapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Show Controls (H)</span>
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>Hide Controls (H)</span>
            </>
          )}
        </button>

        <div
          className={`w-full bg-[#090d16]/95 border border-[#1e293b] rounded-lg px-4 py-3 transition-all duration-200 ${
            controlsCollapsed
              ? 'opacity-0 translate-y-6 pointer-events-none h-0 py-0 overflow-hidden border-transparent'
              : 'opacity-100 translate-y-0'
          }`}
        >
          {/* Row 1: Play/Pause, Scrubber Timeline & Milestone Pins */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setIsPlaying((prev) => !prev)}
              className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors shrink-0 cursor-pointer"
              aria-label={isPlaying ? 'Pause simulation' : 'Play simulation'}
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
            </button>

            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                onQuickJump(0);
              }}
              className="inline-flex items-center justify-center w-9 h-9 rounded-md border border-[#1e293b] bg-[#0e131d] text-slate-300 hover:text-white hover:border-slate-600 transition-colors shrink-0 cursor-pointer"
              aria-label="Reset timeline to T+0"
              title="Reset to T+0h"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400 mb-1">
                <span>
                  Elapsed: <strong className="text-slate-100">T+{simHours.toFixed(1)} h</strong>
                </span>
                <span>
                  TCA in:{' '}
                  <strong className="text-cyan-400">{evaluation.hoursToTca.toFixed(1)} h</strong>
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={scenario.tcaHours}
                step={0.1}
                value={simHours}
                onChange={(e) => {
                  setIsPlaying(false);
                  setSimHours(Number(e.target.value));
                }}
                aria-label="Simulation timeline hours from T+0 to TCA"
                className="telemetry-slider"
              />
              <div className="hidden sm:flex items-center justify-between mt-1.5 gap-2">
                {milestonePins.map((pin) => (
                  <button
                    key={pin.label}
                    type="button"
                    onClick={() => {
                      setIsPlaying(false);
                      onQuickJump(pin.hour);
                    }}
                    className={`text-[10px] font-mono tabular-nums whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      Math.abs(simHours - pin.hour) < 0.7
                        ? 'text-cyan-400 underline underline-offset-2'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {pin.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="hidden md:flex items-center gap-1 border border-[#1e293b] rounded-md p-0.5 bg-[#0e131d] shrink-0">
              {[1, 4, 12].map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => setSimSpeed(spd)}
                  className={`px-2 py-1 text-[11px] font-mono rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    simSpeed === spd
                      ? 'bg-slate-700 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {spd}×
                </button>
              ))}
            </div>
          </div>

          {/* Row 2: Camera Presets & Overlay Toggles */}
          <div className="mt-2.5 pt-2.5 border-t border-[#162032] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 overflow-x-auto">
              {(
                [
                  { id: 'overview', label: 'Orbit Overview', icon: Compass },
                  { id: 'conjunction', label: 'Conjunction', icon: ShieldAlert },
                  { id: 'satellite', label: 'Follow Sat', icon: Navigation },
                  { id: 'bangladesh', label: 'Bangladesh Pass', icon: Eye },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPreset(id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    cameraPreset === id
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent hover:border-[#1e293b]'
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowBubbles((prev) => !prev)}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  showBubbles
                    ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                    : 'border-[#1e293b] text-slate-400 hover:text-slate-200'
                }`}
              >
                Bubbles: {showBubbles ? 'On' : 'Off'}
              </button>
              <button
                type="button"
                onClick={() => setShowEscapePath((prev) => !prev)}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  showEscapePath
                    ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                    : 'border-[#1e293b] text-slate-400 hover:text-slate-200'
                }`}
              >
                Escape Arc: {showEscapePath ? 'On' : 'Off'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
