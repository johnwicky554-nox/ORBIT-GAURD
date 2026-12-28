import * as THREE from 'three';

export interface ProceduralTextureBundle {
  earthAlbedo: THREE.CanvasTexture;
  earthRoughness: THREE.CanvasTexture;
  earthEmissive: THREE.CanvasTexture;
  earthClouds: THREE.CanvasTexture;
  solarPanelAlbedo: THREE.CanvasTexture;
  goldFoilBump: THREE.CanvasTexture;
  dispose: () => void;
}

// Convert geographic (lonDeg, latDeg) into canvas (x, y) for equirectangular projection
function lonLatToXY(lon: number, lat: number, w: number, h: number): [number, number] {
  const x = ((lon + 180) / 360) * w;
  const y = ((90 - lat) / 180) * h;
  return [x, y];
}

function drawPolygon(
  ctx: CanvasRenderingContext2D,
  coords: Array<[number, number]>,
  w: number,
  h: number,
  fill: string,
  stroke?: string,
  lineWidth = 1
) {
  if (coords.length < 3) return;
  ctx.beginPath();
  const [sx, sy] = lonLatToXY(coords[0][0], coords[0][1], w, h);
  ctx.moveTo(sx, sy);
  for (let i = 1; i < coords.length; i++) {
    const [x, y] = lonLatToXY(coords[i][0], coords[i][1], w, h);
    ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

// Simplified stylized continent polygons for recognizable Earth view (with refined South Asia / Bangladesh)
const CONTINENTS: Array<Array<[number, number]>> = [
  // North America
  [
    [-168, 66], [-145, 71], [-125, 70], [-95, 72], [-78, 64], [-64, 59], [-55, 50],
    [-68, 43], [-76, 35], [-81, 25], [-84, 30], [-97, 26], [-94, 18], [-87, 21],
    [-82, 10], [-88, 12], [-96, 16], [-105, 20], [-112, 27], [-118, 33], [-125, 42],
    [-130, 54], [-142, 60], [-156, 56], [-164, 60],
  ],
  // South America
  [
    [-79, 10], [-72, 12], [-60, 8], [-50, 2], [-35, -6], [-38, -16], [-42, -23],
    [-49, -29], [-58, -38], [-66, -46], [-68, -55], [-74, -52], [-73, -38], [-71, -22],
    [-80, -5], [-78, 3],
  ],
  // Greenland
  [
    [-52, 60], [-42, 62], [-20, 72], [-18, 81], [-36, 83], [-58, 80], [-68, 76], [-56, 68],
  ],
  // Europe
  [
    [-10, 36], [-9, 43], [-2, 48], [6, 53], [10, 57], [5, 62], [18, 69], [30, 70],
    [40, 66], [42, 54], [32, 46], [26, 40], [18, 40], [14, 44], [5, 43], [-2, 37],
  ],
  // Africa
  [
    [-17, 15], [-16, 28], [-6, 35], [10, 37], [22, 32], [32, 31], [41, 14], [51, 11],
    [46, 2], [40, -10], [36, -24], [28, -33], [18, -34], [14, -22], [12, -8], [8, 4],
    [0, 5], [-12, 8],
  ],
  // Asia + India + SE Asia
  [
    [28, 41], [40, 44], [42, 54], [42, 66], [65, 70], [105, 73], [145, 71], [176, 66],
    [164, 56], [142, 54], [136, 44], [128, 36], [122, 32], [120, 22], [109, 20],
    [106, 10], [103, 2], [99, 10], [96, 17], [92, 22], [88, 22], [85, 19], [80, 13],
    [77, 8], [73, 15], [70, 22], [65, 25], [56, 26], [52, 20], [44, 13], [36, 28],
  ],
  // Sri Lanka
  [
    [79.7, 9.6], [81.6, 8.2], [81.2, 6.2], [79.9, 6.6],
  ],
  // Australia
  [
    [114, -22], [123, -16], [136, -12], [144, -14], [153, -26], [149, -37],
    [136, -34], [124, -33], [115, -34],
  ],
  // Japan
  [
    [130, 31], [135, 34], [141, 38], [145, 44], [140, 43], [136, 36],
  ],
  // UK
  [
    [-6, 50], [1, 51], [1, 55], [-4, 58], [-6, 55],
  ],
  // Sumatra/Java/Borneo accents
  [
    [95, 5], [103, -2], [106, -6], [114, -8], [112, -7], [104, -5], [98, 1],
  ],
  [
    [109, 1], [117, 6], [118, -2], [111, -3],
  ],
  // Antarctica
  [
    [-180, -72], [-120, -74], [-60, -68], [0, -70], [60, -68], [120, -70], [180, -72],
    [180, -90], [-180, -90],
  ],
];

// Accurate stylized silhouette of Bangladesh for highlighting Meghna-Sat 1's flood-mapping target
const BANGLADESH_POLY: Array<[number, number]> = [
  [88.1, 26.4], [89.5, 26.0], [90.6, 25.2], [92.1, 24.9], [92.4, 23.0],
  [92.3, 21.2], [91.8, 21.8], [91.1, 22.7], [90.4, 22.0], [89.2, 21.7],
  [88.9, 23.2], [88.3, 24.7],
];

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureBundle {
  const W = 2048;
  const H = 1024;

  // 1. Earth Albedo Canvas
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = W;
  albedoCanvas.height = H;
  const aCtx = albedoCanvas.getContext('2d')!;

  const oceanGrad = aCtx.createLinearGradient(0, 0, 0, H);
  oceanGrad.addColorStop(0.0, '#10243d');
  oceanGrad.addColorStop(0.2, '#0a1f3b');
  oceanGrad.addColorStop(0.5, '#071b38');
  oceanGrad.addColorStop(0.8, '#0a203c');
  oceanGrad.addColorStop(1.0, '#152b44');
  aCtx.fillStyle = oceanGrad;
  aCtx.fillRect(0, 0, W, H);

  // Subtle latitude/longitude graticule lines for mission clarity
  aCtx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
  aCtx.lineWidth = 1;
  for (let lon = -180; lon <= 180; lon += 15) {
    const [x] = lonLatToXY(lon, 0, W, H);
    aCtx.beginPath();
    aCtx.moveTo(x, 0);
    aCtx.lineTo(x, H);
    aCtx.stroke();
  }
  for (let lat = -75; lat <= 75; lat += 15) {
    const [, y] = lonLatToXY(0, lat, W, H);
    aCtx.beginPath();
    aCtx.moveTo(0, y);
    aCtx.lineTo(W, y);
    aCtx.stroke();
  }

  // Continental shelf bathymetry glow around Bay of Bengal
  const [bobX, bobY] = lonLatToXY(90.5, 17.5, W, H);
  const bobGlow = aCtx.createRadialGradient(bobX, bobY, 10, bobX, bobY, 140);
  bobGlow.addColorStop(0, 'rgba(14, 116, 144, 0.45)');
  bobGlow.addColorStop(1, 'rgba(14, 116, 144, 0)');
  aCtx.fillStyle = bobGlow;
  aCtx.fillRect(bobX - 150, bobY - 150, 300, 300);

  // Draw landmasses with natural earthy muted palette
  CONTINENTS.forEach((poly, idx) => {
    const isAntarctica = idx === CONTINENTS.length - 1;
    const isGreenland = idx === 2;
    const fill = isAntarctica || isGreenland ? '#94a3b8' : '#233b35';
    const stroke = isAntarctica || isGreenland ? '#cbd5e1' : '#3a6258';
    drawPolygon(aCtx, poly, W, H, fill, stroke, 1.5);
  });

  // Add subtle topographic variation dots (procedural noise patches)
  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * W;
    const y = Math.random() * H;
    const r = 1 + Math.random() * 5;
    aCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.015)' : 'rgba(6,182,212,0.018)';
    aCtx.beginPath();
    aCtx.arc(x, y, r, 0, Math.PI * 2);
    aCtx.fill();
  }

  // Highlight Bangladesh & southern coastal delta
  drawPolygon(aCtx, BANGLADESH_POLY, W, H, '#0891b2', '#22d3ee', 2.5);

  // 2. Earth Roughness Canvas (Ocean shiny = low roughness, land matte = high roughness)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = W;
  roughCanvas.height = H;
  const rCtx = roughCanvas.getContext('2d')!;
  rCtx.fillStyle = '#404040'; // Ocean glossy
  rCtx.fillRect(0, 0, W, H);
  CONTINENTS.forEach((poly) => {
    drawPolygon(rCtx, poly, W, H, '#d8d8d8'); // Land matte
  });

  // 3. Earth Emissive Canvas (subtle city lights + glowing Bangladesh flood-mapping marker)
  const emCanvas = document.createElement('canvas');
  emCanvas.width = W;
  emCanvas.height = H;
  const eCtx = emCanvas.getContext('2d')!;
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, W, H);

  const cityHubs: Array<[number, number, number]> = [
    [90.4, 23.8, 12], // Dhaka
    [91.8, 22.3, 9],  // Chattogram
    [88.3, 22.5, 10], // Kolkata
    [77.2, 28.6, 12], // Delhi
    [72.8, 19.0, 10], // Mumbai
    [100.5, 13.7, 9], // Bangkok
    [103.8, 1.3, 8],  // Singapore
    [116.4, 39.9, 12],// Beijing
    [121.4, 31.2, 12],// Shanghai
    [139.7, 35.7, 13],// Tokyo
    [55.3, 25.2, 8],  // Dubai
    [2.3, 48.8, 11],  // Paris
    [-0.1, 51.5, 11], // London
    [-74.0, 40.7, 13],// NYC
    [-87.6, 41.8, 9], // Chicago
    [-118.2, 34.0, 11],// LA
    [-46.6, -23.5, 10],// Sao Paulo
    [31.2, 30.0, 9],  // Cairo
  ];

  cityHubs.forEach(([lon, lat, radius]) => {
    const [cx, cy] = lonLatToXY(lon, lat, W, H);
    const g = eCtx.createRadialGradient(cx, cy, 1, cx, cy, radius * 2);
    g.addColorStop(0, 'rgba(251, 191, 36, 0.85)');
    g.addColorStop(0.4, 'rgba(245, 158, 11, 0.35)');
    g.addColorStop(1, 'rgba(245, 158, 11, 0)');
    eCtx.fillStyle = g;
    eCtx.fillRect(cx - radius * 2, cy - radius * 2, radius * 4, radius * 4);
  });

  // Southern Bangladesh coastal flood-mapping zone highlight
  const [bdX, bdY] = lonLatToXY(90.5, 22.3, W, H);
  const bdGlow = eCtx.createRadialGradient(bdX, bdY, 2, bdX, bdY, 36);
  bdGlow.addColorStop(0, 'rgba(34, 211, 238, 0.95)');
  bdGlow.addColorStop(0.5, 'rgba(6, 182, 212, 0.45)');
  bdGlow.addColorStop(1, 'rgba(6, 182, 212, 0)');
  eCtx.fillStyle = bdGlow;
  eCtx.fillRect(bdX - 40, bdY - 40, 80, 80);

  // 4. Thin procedural cloud layer
  const cloudCanvas = document.createElement('canvas');
  cloudCanvas.width = 1024;
  cloudCanvas.height = 512;
  const cCtx = cloudCanvas.getContext('2d')!;
  cCtx.clearRect(0, 0, 1024, 512);
  for (let i = 0; i < 420; i++) {
    const cx = Math.random() * 1024;
    const cy = 40 + Math.random() * 432;
    const rx = 18 + Math.random() * 75;
    const ry = 4 + Math.random() * 16;
    const alpha = 0.04 + Math.random() * 0.1;
    const g = cCtx.createRadialGradient(cx, cy, 1, cx, cy, rx);
    g.addColorStop(0, `rgba(226, 232, 240, ${alpha})`);
    g.addColorStop(1, 'rgba(226, 232, 240, 0)');
    cCtx.save();
    cCtx.translate(cx, cy);
    cCtx.scale(1, ry / rx);
    cCtx.fillStyle = g;
    cCtx.beginPath();
    cCtx.arc(0, 0, rx, 0, Math.PI * 2);
    cCtx.fill();
    cCtx.restore();
  }

  // 5. Solar panel photovoltaic texture
  const spCanvas = document.createElement('canvas');
  spCanvas.width = 512;
  spCanvas.height = 256;
  const spCtx = spCanvas.getContext('2d')!;
  spCtx.fillStyle = '#0c1f3d';
  spCtx.fillRect(0, 0, 512, 256);
  const cols = 16;
  const rows = 8;
  const cw = 512 / cols;
  const ch = 256 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      spCtx.fillStyle = (r + c) % 2 === 0 ? '#112a54' : '#0f254a';
      spCtx.fillRect(c * cw + 2, r * ch + 2, cw - 4, ch - 4);
      // fine silver busbar
      spCtx.fillStyle = 'rgba(148, 163, 184, 0.35)';
      spCtx.fillRect(c * cw + 2, r * ch + ch * 0.5, cw - 4, 1);
    }
  }
  spCtx.strokeStyle = '#64748b';
  spCtx.lineWidth = 4;
  spCtx.strokeRect(2, 2, 508, 252);

  // 6. Gold MLI thermal foil crinkle bump map
  const foilCanvas = document.createElement('canvas');
  foilCanvas.width = 256;
  foilCanvas.height = 256;
  const fCtx = foilCanvas.getContext('2d')!;
  fCtx.fillStyle = '#808080';
  fCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const s = 6 + Math.random() * 18;
    const shade = 75 + Math.floor(Math.random() * 130);
    fCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
    fCtx.beginPath();
    fCtx.moveTo(x, y);
    fCtx.lineTo(x + s, y + (Math.random() - 0.5) * s);
    fCtx.lineTo(x + (Math.random() - 0.5) * s, y + s);
    fCtx.closePath();
    fCtx.fill();
  }

  const configureColorTex = (canvas: HTMLCanvasElement) => {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxAnisotropy;
    t.needsUpdate = true;
    return t;
  };

  const configureDataTex = (canvas: HTMLCanvasElement) => {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.NoColorSpace;
    t.anisotropy = maxAnisotropy;
    t.needsUpdate = true;
    return t;
  };

  const earthAlbedo = configureColorTex(albedoCanvas);
  const earthRoughness = configureDataTex(roughCanvas);
  const earthEmissive = configureColorTex(emCanvas);
  const earthClouds = configureColorTex(cloudCanvas);
  const solarPanelAlbedo = configureColorTex(spCanvas);
  const goldFoilBump = configureDataTex(foilCanvas);

  return {
    earthAlbedo,
    earthRoughness,
    earthEmissive,
    earthClouds,
    solarPanelAlbedo,
    goldFoilBump,
    dispose: () => {
      earthAlbedo.dispose();
      earthRoughness.dispose();
      earthEmissive.dispose();
      earthClouds.dispose();
      solarPanelAlbedo.dispose();
      goldFoilBump.dispose();
    },
  };
}
