import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';

const t = window.SolarI18n?.t || ((key) => key);
import {
  AssetBank,
  createBeltInstancedMesh,
  createEpochVisualGroup,
  createMoonMesh,
  createPlanetBody,
  createSunSystem
} from './celestial-bodies.js';

const SCALE = 50;
const AU_KM = window.OrbitMath.KILOMETERS_PER_AU;
const AXIAL_POLES = window.OrbitMath.PLANET_POLES;
const SATURN_RING_OUTER_KM = 140220;
const SATELLITE_MARKER_PIXELS = 8;

const planetSizeInput = document.getElementById('planet-size');
const planetSizeOutput = document.getElementById('planet-size-value');
const sizeScaleNote = document.getElementById('size-scale-note');
const dateInput = document.getElementById('orbit-date');
const sceneHost = document.getElementById('orbit-scene');
const factsPanel = document.getElementById('planet-facts');
const sceneDateLabel = document.getElementById('scene-date-label');
const sceneEpochLabel = document.getElementById('scene-epoch-label');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const today = new Date();
const formatDateISO = (d) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
const todayISO = formatDateISO(new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())));
dateInput.value = todayISO;
sceneDateLabel.textContent = todayISO;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#080B12');

const camera = new THREE.PerspectiveCamera(44, 1, 0.01, 30000);
camera.position.set(1450, 1080, 1650);
const initialCameraPosition = camera.position.clone();

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: false,
  logarithmicDepthBuffer: true,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.domElement.setAttribute('aria-hidden', 'true');
sceneHost.appendChild(renderer.domElement);

const labelRenderer = new CSS2DRenderer();
labelRenderer.domElement.className = 'scene-label-layer';
sceneHost.appendChild(labelRenderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.075;
controls.minDistance = 0.04;
controls.maxDistance = 7500;
controls.target.set(0, 0, 0);
controls.listenToKeyEvents(window);

const assets = new AssetBank(document.body.dataset.staticBase || '/static/solar_system/', renderer.capabilities.getMaxAnisotropy());

// Physical lighting from central Sun without artificial distance blow-out on inner planets
scene.add(new THREE.AmbientLight('#24324E', 0.24));
scene.add(new THREE.HemisphereLight('#88A9DF', '#0B101D', 0.14));
const sunlight = new THREE.PointLight('#FFF3D6', 2.85, 0, 0);
sunlight.position.set(0, 0, 0);
scene.add(sunlight);

const sunSystem = createSunSystem(assets);
scene.add(sunSystem.group);

const planetObjects = new Map();
const satelliteObjects = [];
let clickableObjects = [sunSystem.mesh];
const planetLabelElements = [];
const poleQuaternions = new Map();
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

let satelliteRecords = null;
let satelliteDetails = null;
let currentSatellitePlanet = '';
let activeSatelliteFilter = 'all';
let satelliteSearchQuery = '';
let activeSatelliteCode = '';

let cameraTransition = null;
let activePlanetId = '';
let activeObjectKind = 'overview'; // 'overview' | 'sun' | 'planet' | 'satellite'
let activeInspectorTab = 'specs'; // 'specs' | 'story' | 'moons'
let currentDate = todayISO;
let currentJulianDay = window.OrbitMath.julianDay(todayISO);
let activeEpochId = 'present';
let isPlaying = false;
let simDaysPerSecond = 10;
let lastFrameTime = performance.now();

let showOrbits = true;
let showBelts = true;
let showConstellations = true;
let showLabels = true;

let beltsGroup = null;
let constellationsGroup = null;
let skyDome = null;
const epochVisuals = createEpochVisualGroup(SCALE);
scene.add(epochVisuals.group);

// Cancel automated camera transition when user interacts manually
controls.addEventListener('start', () => {
  cameraTransition = null;
});

function rebuildClickableObjects() {
  clickableObjects = [
    sunSystem.mesh,
    ...[...planetObjects.values()].map(({ mesh }) => mesh),
    ...satelliteObjects.filter(({ mesh }) => mesh.visible).map(({ mesh }) => mesh)
  ];
}

function scenePosition(position) {
  return new THREE.Vector3(position.x * SCALE, position.z * SCALE, -position.y * SCALE);
}

function referencePoleQuaternion(planetId) {
  if (poleQuaternions.has(planetId)) return poleQuaternions.get(planetId);
  const [ra, dec] = AXIAL_POLES[planetId];
  const rightAscension = THREE.MathUtils.degToRad(ra);
  const declination = THREE.MathUtils.degToRad(dec);
  const obliquity = THREE.MathUtils.degToRad(window.OrbitMath.OBLIQUITY_J2000_DEG);
  const equatorial = new THREE.Vector3(
    Math.cos(declination) * Math.cos(rightAscension),
    Math.cos(declination) * Math.sin(rightAscension),
    Math.sin(declination)
  );
  const ecliptic = new THREE.Vector3(
    equatorial.x,
    equatorial.y * Math.cos(obliquity) + equatorial.z * Math.sin(obliquity),
    -equatorial.y * Math.sin(obliquity) + equatorial.z * Math.cos(obliquity)
  );
  const scenePole = new THREE.Vector3(ecliptic.x, ecliptic.z, -ecliptic.y).normalize();
  const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), scenePole);
  poleQuaternions.set(planetId, quaternion);
  return quaternion;
}

function elementsAtJulianDay(planet, jd) {
  const centuries = (jd - window.OrbitMath.J2000_JULIAN_DAY) / 36525;
  const elements = Object.fromEntries(
    Object.entries(planet.elements).map(([key, [base, rate]]) => [key, base + rate * centuries])
  );
  elements.meanAnomaly = window.OrbitMath.normalizeRadians(window.OrbitMath.degreesToRadians(elements.l - elements.peri));
  elements.omega = window.OrbitMath.degreesToRadians(elements.peri - elements.node);
  elements.inclination = window.OrbitMath.degreesToRadians(elements.i);
  elements.ascendingNode = window.OrbitMath.degreesToRadians(elements.node);
  return elements;
}

function planetScenePositionAtJD(planet, jd) {
  const elements = elementsAtJulianDay(planet, jd);
  return scenePosition(window.OrbitMath.positionInEcliptic(elements, elements.meanAnomaly));
}

function julianDayToISODate(jd) {
  const ms = (jd - 2440587.5) * window.OrbitMath.MILLISECONDS_PER_DAY;
  const d = new Date(ms);
  return formatDateISO(d);
}

function planetRadius(planet) {
  return Math.max(0.018, (planet.diameterKm / AU_KM * SCALE / 2) * Number(planetSizeInput.value));
}

function solarRadius() {
  const epoch = window.OrbitMath.COSMIC_EPOCHS.find((item) => item.id === activeEpochId);
  const epochScale = epoch ? epoch.sunScale : 1;
  return (1392700 / AU_KM * SCALE / 2) * Number(planetSizeInput.value) * epochScale;
}

// Sun Label
const sunLabelElement = document.createElement('button');
sunLabelElement.type = 'button';
sunLabelElement.className = 'sun-scene-label';
sunLabelElement.textContent = 'Солнце';
sunLabelElement.setAttribute('aria-label', 'Показать сведения о Солнце');
const sunLabel = new CSS2DObject(sunLabelElement);
sunLabel.position.set(0, solarRadius() + 0.25, 0);
scene.add(sunLabel);
sunLabelElement.addEventListener('click', selectSun);

function makePlanetLabel(planet) {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = 'planet-scene-label';
  element.textContent = planet.name;
  element.dataset.planet = planet.id;
  element.setAttribute('aria-label', `Показать сведения о планете ${planet.name}`);
  element.style.setProperty('--planet-color', planet.color);
  planetLabelElements.push(element);
  element.addEventListener('click', () => selectPlanet(planet));
  const label = new CSS2DObject(element);
  label.position.set(0, planetRadius(planet) + 0.14, 0);
  return label;
}

function createSkyAndStars() {
  // Subtle Milky Way background dome
  const skyGeo = new THREE.SphereGeometry(14500, 32, 24);
  const skyMat = new THREE.MeshBasicMaterial({
    color: '#0D1528',
    side: THREE.BackSide,
    transparent: true,
    opacity: 0.34,
    depthWrite: false
  });
  skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.raycast = () => {};
  scene.add(skyDome);
  assets.loadTexture('textures/planets/milky_way.jpg', { srgb: true }).then((tex) => {
    if (!tex) return;
    skyMat.map = tex;
    skyMat.color.set('#7C92B8');
    skyMat.needsUpdate = true;
  });

  // Spectral starfield (O/B blue-white, A/F white, G yellow, K/M orange)
  const positions = [];
  const colors = [];
  let state = 20261020;
  const random = () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const starPalette = [
    new THREE.Color('#AFCBFF'),
    new THREE.Color('#E8EFFD'),
    new THREE.Color('#FFF2D6'),
    new THREE.Color('#F5C38E')
  ];
  for (let index = 0; index < 1800; index += 1) {
    const azimuth = random() * Math.PI * 2;
    const elevation = Math.acos(2 * random() - 1);
    const radius = 9200 + random() * 3500;
    positions.push(
      radius * Math.sin(elevation) * Math.cos(azimuth),
      radius * Math.cos(elevation),
      radius * Math.sin(elevation) * Math.sin(azimuth)
    );
    const tint = starPalette[Math.floor(random() * starPalette.length)];
    const brightness = 0.55 + random() * 0.45;
    colors.push(tint.r * brightness, tint.g * brightness, tint.b * brightness);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const stars = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({
      size: 1.85,
      sizeAttenuation: false,
      vertexColors: true,
      transparent: true,
      opacity: 0.78
    })
  );
  stars.raycast = () => {};
  scene.add(stars);
}

function createConstellations() {
  const constellations = [
    {
      name: 'Большая Медведица',
      stars: [[165.93, 61.75], [165.46, 56.38], [178.46, 53.69], [183.86, 57.03], [193.51, 55.96], [201.30, 54.93], [206.89, 49.31]],
      links: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [3, 6]]
    },
    {
      name: 'Кассиопея',
      stars: [[2.30, 59.15], [10.30, 56.54], [14.18, 60.72], [21.45, 60.24], [28.60, 63.67]],
      links: [[0, 1], [1, 2], [2, 3], [3, 4]]
    },
    {
      name: 'Орион',
      stars: [[88.79, 7.41], [81.28, 6.35], [85.19, -1.94], [84.05, -1.20], [83.00, -0.30], [78.63, -8.20], [86.94, -9.67]],
      links: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 0]]
    },
    {
      name: 'Лебедь',
      stars: [[310.36, 45.28], [305.56, 40.26], [292.68, 27.96], [296.24, 45.13], [311.55, 33.97]],
      links: [[0, 1], [1, 2], [3, 1], [1, 4]]
    }
  ];
  const skyDistance = 10400;
  const obliquity = THREE.MathUtils.degToRad(window.OrbitMath.OBLIQUITY_J2000_DEG);
  const toSkyPosition = ([raDegrees, decDegrees]) => {
    const ra = THREE.MathUtils.degToRad(raDegrees);
    const dec = THREE.MathUtils.degToRad(decDegrees);
    const x = Math.cos(dec) * Math.cos(ra);
    const y = Math.cos(dec) * Math.sin(ra);
    const z = Math.sin(dec);
    return new THREE.Vector3(
      x * skyDistance,
      (-y * Math.sin(obliquity) + z * Math.cos(obliquity)) * skyDistance,
      -(y * Math.cos(obliquity) + z * Math.sin(obliquity)) * skyDistance
    );
  };

  constellationsGroup = new THREE.Group();
  for (const constellation of constellations) {
    const points = constellation.stars.map(toSkyPosition);
    constellation.links.forEach(([start, end]) => {
      const geometry = new THREE.BufferGeometry().setFromPoints([points[start], points[end]]);
      const line = new THREE.Line(geometry, new THREE.LineBasicMaterial({
        color: '#6E89B4',
        transparent: true,
        opacity: 0.22
      }));
      line.raycast = () => {};
      constellationsGroup.add(line);
    });
    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    const stars = new THREE.Points(geometry, new THREE.PointsMaterial({
      color: '#DFE9FA',
      size: 2.8,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.85
    }));
    stars.raycast = () => {};
    constellationsGroup.add(stars);

    const center = points.reduce((sum, point) => sum.add(point), new THREE.Vector3()).multiplyScalar(1 / points.length);
    const label = document.createElement('span');
    label.className = 'constellation-label';
    label.textContent = constellation.name;
    const object = new CSS2DObject(label);
    object.position.copy(center);
    constellationsGroup.add(object);
  }
  scene.add(constellationsGroup);
}

function createBelts() {
  beltsGroup = new THREE.Group();
  const mainBelt = createBeltInstancedMesh(1100, 2.15, 3.25, SCALE, 0.28, 210330, '#8A8177');
  const kuiperBelt = createBeltInstancedMesh(900, 30.8, 46.0, SCALE, 2.2, 300460, '#7289A8');
  beltsGroup.add(mainBelt, kuiperBelt);
  scene.add(beltsGroup);
}

function createPlanet(planet) {
  const group = new THREE.Group();
  group.userData.planet = planet;
  const bodyFrame = new THREE.Group();
  bodyFrame.quaternion.copy(referencePoleQuaternion(planet.id));

  const flattening = window.OrbitMath.PLANET_FLATTENING[planet.id] ?? 0;
  const body = createPlanetBody(planet, flattening, assets);
  bodyFrame.add(body.spinGroup);

  if (body.ringMesh) {
    bodyFrame.add(body.ringMesh);
  }

  group.add(bodyFrame);
  const labelObject = makePlanetLabel(planet);
  group.add(labelObject);

  const orbitMaterial = new THREE.LineBasicMaterial({
    color: planet.color,
    transparent: true,
    opacity: 0.56
  });
  const orbit = new THREE.LineLoop(new THREE.BufferGeometry(), orbitMaterial);
  orbit.frustumCulled = false;
  orbit.raycast = () => {};
  scene.add(orbit);
  scene.add(group);

  planetObjects.set(planet.id, {
    group,
    bodyFrame,
    spinGroup: body.spinGroup,
    mesh: body.mesh,
    cloudMesh: body.cloudMesh,
    atmosphereMesh: body.atmosphereMesh,
    ringMesh: body.ringMesh,
    oblateness: body.oblateness,
    cloudScale: body.cloudScale,
    atmosphereScale: body.atmosphereScale,
    labelObject,
    orbit,
    planet
  });
}

function updatePlanetSize() {
  const multiplier = Number(planetSizeInput.value);
  const currentSunRadius = solarRadius();
  sunSystem.mesh.scale.setScalar(currentSunRadius);
  sunSystem.corona.scale.setScalar(currentSunRadius * 3.1);
  sunLabel.position.y = currentSunRadius + 0.25;

  for (const entry of planetObjects.values()) {
    const radius = planetRadius(entry.planet);
    entry.mesh.scale.set(radius, radius, radius * entry.oblateness);
    if (entry.cloudMesh) {
      const cr = radius * entry.cloudScale;
      entry.cloudMesh.scale.set(cr, cr, cr * entry.oblateness);
    }
    if (entry.atmosphereMesh) {
      const ar = radius * entry.atmosphereScale;
      entry.atmosphereMesh.scale.set(ar, ar, ar * entry.oblateness);
    }
    if (entry.ringMesh) {
      entry.ringMesh.scale.setScalar(radius);
    }
    entry.labelObject.position.y = radius + 0.14;
  }

  planetSizeOutput.value = `${multiplier}×`;
  planetSizeOutput.textContent = `${multiplier}×`;
  if (sizeScaleNote) sizeScaleNote.textContent = `${multiplier}×`;

  satelliteObjects.forEach(({ mesh, orbit, satellite }) => {
    const diameter = satelliteDetails?.[satellite.code]?.diameterKm;
    const radius = diameter ? diameter / AU_KM * SCALE * multiplier / 2 : 0.00006 * multiplier / 35;
    mesh.userData.physicalRadius = Math.max(0.00006, radius);
    orbit.scale.setScalar(multiplier);
  });

  updateSatellitePositions();
  updateSatelliteMarkerSizes();
}

function updateOrbitCurves(jd) {
  for (const { orbit, planet } of planetObjects.values()) {
    const elements = elementsAtJulianDay(planet, jd);
    const points = [];
    for (let index = 0; index < 360; index += 1) {
      points.push(scenePosition(window.OrbitMath.positionInEcliptic(elements, (2 * Math.PI * index) / 360)));
    }
    orbit.geometry.dispose();
    orbit.geometry = new THREE.BufferGeometry().setFromPoints(points);
  }
}

function updatePlanetPositionsAndSpins(jd, { refreshOrbits = false } = {}) {
  const prevFocusedPos = getFocusedWorldPosition();

  for (const entry of planetObjects.values()) {
    const position = planetScenePositionAtJD(entry.planet, jd);
    entry.group.position.copy(position);
    entry.spinGroup.rotation.z = window.OrbitMath.planetRotationRadians(entry.planet, jd);
  }
  if (refreshOrbits) {
    updateOrbitCurves(jd);
  }
  updateSatellitePositions(jd);

  if (prevFocusedPos && !cameraTransition) {
    const nextFocusedPos = getFocusedWorldPosition();
    if (nextFocusedPos) {
      const delta = nextFocusedPos.sub(prevFocusedPos);
      camera.position.add(delta);
      controls.target.add(delta);
    }
  }
}

function getFocusedWorldPosition() {
  if (activeObjectKind === 'planet' && activePlanetId && planetObjects.has(activePlanetId)) {
    return planetObjects.get(activePlanetId).group.position.clone();
  }
  if (activeObjectKind === 'satellite' && activeSatelliteCode) {
    const satObj = satelliteObjects.find((item) => item.satellite.code === activeSatelliteCode);
    if (satObj) return satObj.mesh.position.clone();
  }
  return null;
}

function clearSatellites() {
  satelliteObjects.forEach((object) => {
    scene.remove(object.mesh);
    if (object.mesh.userData.ownsGeometry) {
      object.mesh.geometry.dispose();
    }
    object.mesh.material.dispose();
    scene.remove(object.orbit);
    object.orbit.geometry.dispose();
    object.orbit.material.dispose();
  });
  satelliteObjects.length = 0;
  activeSatelliteCode = '';
  rebuildClickableObjects();
}

function satelliteSceneRelative(satellite, anomaly, multiplier = Number(planetSizeInput.value)) {
  const relative = window.OrbitMath.satellitePositionInEcliptic(satellite, anomaly);
  const position = scenePosition({
    x: relative.xKm / AU_KM,
    y: relative.yKm / AU_KM,
    z: relative.zKm / AU_KM
  });
  const currentMultiplier = Number(planetSizeInput.value);
  const physicalDistance = position.length() * multiplier;
  const host = window.OrbitMath.PLANETS.find((planet) => planet.id === satellite.planetId);
  const hostRadius = (planetRadius(host) / currentMultiplier) * multiplier;
  const displayDistance = hostRadius * (1 + 1.5 * Math.log1p(physicalDistance / hostRadius));
  return position.setLength(displayDistance);
}

function satelliteDisplayExtent(satellite) {
  const host = window.OrbitMath.PLANETS.find((planet) => planet.id === satellite.planetId);
  const multiplier = Number(planetSizeInput.value);
  const hostRadius = planetRadius(host);
  const apoapsis = satellite.aKm * (1 + satellite.eccentricity) / AU_KM * SCALE * multiplier;
  return hostRadius * (1 + 1.5 * Math.log1p(apoapsis / hostRadius));
}

function updateSatellitePositions(jd = currentJulianDay) {
  const dateStr = julianDayToISODate(jd);
  const dayFraction = jd - window.OrbitMath.julianDay(dateStr);
  satelliteObjects.forEach(({ mesh, orbit, satellite, host }) => {
    const baseAnomaly = window.OrbitMath.satelliteMeanAnomalyAtDate(satellite, dateStr);
    const anomaly = window.OrbitMath.normalizeRadians(
      baseAnomaly + (2 * Math.PI * dayFraction) / satellite.periodDays
    );
    const hostPosition = planetObjects.get(host).group.position;
    mesh.position.copy(hostPosition).add(satelliteSceneRelative(satellite, anomaly));
    // Tidally locked or slow spin for moons
    mesh.rotation.z = anomaly;
    orbit.position.copy(hostPosition);
  });
}

function updateSatelliteMarkerSizes() {
  if (!satelliteObjects.length) return;
  const viewportHeight = Math.max(1, sceneHost.clientHeight);
  satelliteObjects.forEach(({ mesh, host }) => {
    if (!mesh.visible) return;
    const hostRadius = planetRadius(window.OrbitMath.PLANETS.find((planet) => planet.id === host));
    const cameraDistance = camera.position.distanceTo(mesh.position);
    const screenRadius = cameraDistance *
      Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) *
      SATELLITE_MARKER_PIXELS / viewportHeight;
    const markerRadius = Math.min(screenRadius, hostRadius * 0.36);
    mesh.scale.setScalar(Math.max(mesh.userData.physicalRadius, markerRadius));
  });
}

function matchesSatelliteFilter(satellite) {
  if (activeSatelliteFilter === 'major') {
    return Boolean(satelliteDetails?.[satellite.code]);
  }
  if (activeSatelliteFilter === 'regular') {
    return satellite.inclination <= 90 && satellite.frame !== 'ecliptic';
  }
  if (activeSatelliteFilter === 'irregular') {
    return satellite.inclination > 90 || satellite.frame === 'ecliptic';
  }
  return true;
}

function applySatelliteFilters() {
  const q = satelliteSearchQuery.trim().toLowerCase();
  let visibleCount = 0;
  satelliteObjects.forEach(({ mesh, orbit, satellite }) => {
    const ok = matchesSatelliteFilter(satellite) && (!q || satellite.name.toLowerCase().includes(q));
    mesh.visible = ok;
    orbit.visible = ok && showOrbits;
    if (ok) visibleCount += 1;
    const isSelected = satellite.code === activeSatelliteCode;
    orbit.material.opacity = isSelected ? 0.92 : (satelliteDetails?.[satellite.code] ? 0.28 : 0.09);
    orbit.material.color.set(isSelected ? '#E6A45B' : window.OrbitMath.PLANETS.find((p) => p.id === satellite.planetId).color);
  });
  rebuildClickableObjects();
  updateSatelliteMarkerSizes();
  return visibleCount;
}

function renderSatellites(planetId) {
  clearSatellites();
  currentSatellitePlanet = planetId;
  if (!planetId) return;
  const records = satelliteRecords.filter((satellite) => satellite.planetId === planetId);
  const hostPlanet = window.OrbitMath.PLANETS.find((planet) => planet.id === planetId);
  const multiplier = Number(planetSizeInput.value);

  records.forEach((satellite) => {
    const details = satelliteDetails[satellite.code];
    const diameter = details?.diameterKm;
    const radius = diameter
      ? (diameter / AU_KM * SCALE * multiplier) / 2
      : 0.00006 * multiplier / 35;

    const mesh = createMoonMesh(satellite, details, assets);
    mesh.userData.physicalRadius = Math.max(0.00006, radius);
    mesh.scale.setScalar(mesh.userData.physicalRadius);

    const orbitPoints = [];
    for (let index = 0; index < 120; index += 1) {
      orbitPoints.push(satelliteSceneRelative(satellite, (2 * Math.PI * index) / 120, 1));
    }
    const orbit = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(orbitPoints),
      new THREE.LineBasicMaterial({
        color: hostPlanet.color,
        transparent: true,
        opacity: details ? 0.28 : 0.09
      })
    );
    orbit.frustumCulled = false;
    orbit.raycast = () => {};
    orbit.scale.setScalar(multiplier);

    scene.add(mesh);
    scene.add(orbit);
    satelliteObjects.push({ mesh, orbit, satellite, host: planetId });
  });

  updateSatellitePositions();
  applySatelliteFilters();
}

function satelliteWord(count) {
  if (window.SolarI18n?.language === 'en') {
    return count === 1 ? 'satellite' : 'satellites';
  }
  const finalTwo = count % 100;
  if (finalTwo >= 11 && finalTwo <= 14) return 'спутников';
  const finalDigit = count % 10;
  if (finalDigit === 1) return 'спутник';
  if (finalDigit >= 2 && finalDigit <= 4) return 'спутника';
  return 'спутников';
}

async function ensureSatellitesLoaded() {
  if (satelliteRecords !== null && satelliteDetails !== null) return;
  const [catalogResponse, detailsResponse] = await Promise.all([
    fetch(document.body.dataset.satelliteCatalog),
    fetch(document.body.dataset.satelliteDetails)
  ]);
  if (!catalogResponse.ok) throw new Error(`Не удалось загрузить каталог спутников: HTTP ${catalogResponse.status}`);
  if (!detailsResponse.ok) throw new Error(`Не удалось загрузить характеристики спутников: HTTP ${detailsResponse.status}`);
  const [records, details] = await Promise.all([catalogResponse.json(), detailsResponse.json()]);
  if (!Array.isArray(records) || !details || Array.isArray(details) || typeof details !== 'object') {
    throw new Error('Каталоги орбит спутников имеют неверный формат.');
  }
  satelliteRecords = records;
  satelliteDetails = details;
}

async function toggleSatelliteSystem(planetId, enabled) {
  if (enabled) {
    await ensureSatellitesLoaded();
  }
  renderSatellites(enabled ? planetId : (currentSatellitePlanet === planetId ? '' : currentSatellitePlanet));
}

function renderPlanetToggles() {
  const host = document.getElementById('satellite-planet-toggles');
  const hostIds = new Set(['earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune']);
  window.OrbitMath.PLANETS.filter((planet) => hostIds.has(planet.id)).forEach((planet) => {
    const label = document.createElement('label');
    label.className = 'satellite-toggle';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.value = planet.id;
    checkbox.setAttribute('aria-label', `Показать спутники планеты ${planet.name}`);
    checkbox.addEventListener('change', async () => {
      const status = document.getElementById('satellite-status');
      if (checkbox.checked) {
        host.querySelectorAll('input[type="checkbox"]').forEach((other) => {
          if (other !== checkbox) other.checked = false;
        });
      }
      status.textContent = checkbox.checked ? t('loadingSatellites') : t('satellitesHidden');
      try {
        await toggleSatelliteSystem(planet.id, checkbox.checked);
        if (checkbox.checked) {
          const records = satelliteRecords.filter((satellite) => satellite.planetId === planet.id);
          const knownSizes = records.filter((satellite) => satelliteDetails[satellite.code]?.diameterKm).length;
          status.textContent = `${t('satellitesShown')} ${records.length} ${satelliteWord(records.length)}; ${t('physicalDataFor')} ${knownSizes}.`;
          selectPlanet(planet);
        } else if (activePlanetId === planet.id) {
          showPlanetFacts(planet);
        }
      } catch (error) {
        checkbox.checked = false;
        renderSatellites('');
        status.textContent = `${t('satelliteLoadError')}: ${error.message}`;
        console.error('Не удалось показать спутники выбранной планеты.', error);
      }
    });
    const name = document.createElement('span');
    name.textContent = planet.name;
    label.append(checkbox, name);
    host.appendChild(label);
  });
}

function renderInspectorTabs(activeTab, hasMoonsTab, onTabChange) {
  const tabsHtml = `
    <div class="inspector-tabs" role="tablist">
      <button type="button" role="tab" data-tab="specs" aria-selected="${activeTab === 'specs'}">${t('specs')}</button>
      <button type="button" role="tab" data-tab="story" aria-selected="${activeTab === 'story'}">${t('story')}</button>
      ${hasMoonsTab ? `<button type="button" role="tab" data-tab="moons" aria-selected="${activeTab === 'moons'}">${t('moons')}</button>` : ''}
    </div>`;
  return tabsHtml;
}

function attachTabListeners(rerender) {
  factsPanel.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeInspectorTab = btn.dataset.tab;
      rerender();
    });
  });
}

function showPlanetFacts(planet) {
  const elements = elementsAtJulianDay(planet, currentJulianDay);
  const rotation = `${Math.abs(planet.rotationHours).toLocaleString('ru-RU')} ч${planet.rotationHours < 0 ? ' · ретроградное' : ''}`;
  const hasMoons = ['earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'].includes(planet.id);
  if (!hasMoons && activeInspectorTab === 'moons') activeInspectorTab = 'specs';

  let bodyHtml = '';
  if (activeInspectorTab === 'specs') {
    bodyHtml = `
      <dl>
        <div><dt>Средний диаметр</dt><dd>${planet.diameterKm.toLocaleString('ru-RU')} км</dd></div>
        <div><dt>Масса</dt><dd>${planet.mass24Kg.toLocaleString('ru-RU')} × 10²⁴ кг</dd></div>
        <div><dt>Плотность</dt><dd>${planet.densityKgM3.toLocaleString('ru-RU')} кг/м³</dd></div>
        <div><dt>Гравитация</dt><dd>${planet.gravity}</dd></div>
        <div><dt>Большая полуось</dt><dd>${elements.a.toLocaleString('ru-RU', { minimumFractionDigits: 6, maximumFractionDigits: 6 })} а.е.</dd></div>
        <div><dt>Эксцентриситет</dt><dd>${elements.e.toLocaleString('ru-RU', { minimumFractionDigits: 5, maximumFractionDigits: 5 })}</dd></div>
        <div><dt>Наклон орбиты</dt><dd>${elements.i.toLocaleString('ru-RU', { minimumFractionDigits: 3, maximumFractionDigits: 3 })}° к эклиптике</dd></div>
        <div><dt>Наклон оси</dt><dd>${planet.axialTiltDeg.toLocaleString('ru-RU')}°</dd></div>
        <div><dt>Период обращения</dt><dd>${planet.orbitalPeriodDays.toLocaleString('ru-RU')} сут</dd></div>
        <div><dt>Вращение вокруг оси</dt><dd>${rotation}</dd></div>
        <div><dt>Температура</dt><dd>${planet.temperature}</dd></div>
        <div><dt>Атмосфера</dt><dd>${planet.atmosphere}</dd></div>
      </dl>`;
  } else if (activeInspectorTab === 'story') {
    bodyHtml = `
      <div class="story-stack">
        <div><h4>Строение и рельеф</h4><p>${planet.interior}</p></div>
        <div><h4>Космические миссии</h4><p>${planet.missions}</p></div>
        <div><h4>Формирование и прошлое</h4><p>${planet.history}</p></div>
        <div><h4>Будущее (научные модели)</h4><p>${planet.future}</p></div>
      </div>`;
  } else if (activeInspectorTab === 'moons') {
    const isLoadedForPlanet = currentSatellitePlanet === planet.id && satelliteRecords;
    if (!isLoadedForPlanet) {
      bodyHtml = `
        <div class="moons-panel-empty">
          <p>Для планеты ${planet.name} в модели можно отобразить все орбиты из каталога NASA/JPL.</p>
          <button type="button" class="primary-action-btn" id="btn-load-planet-moons">Показать спутники (${planet.name})</button>
        </div>`;
    } else {
      const allForPlanet = satelliteRecords.filter((s) => s.planetId === planet.id);
      const filtered = allForPlanet.filter((s) => {
        const q = satelliteSearchQuery.trim().toLowerCase();
        return matchesSatelliteFilter(s) && (!q || s.name.toLowerCase().includes(q));
      });
      bodyHtml = `
        <div class="moons-browser">
          <div class="moon-filter-row">
            <button type="button" data-sat-filter="all" class="${activeSatelliteFilter === 'all' ? 'is-active' : ''}">${t('all')} (${allForPlanet.length})</button>
            <button type="button" data-sat-filter="major" class="${activeSatelliteFilter === 'major' ? 'is-active' : ''}">${t('major')}</button>
            <button type="button" data-sat-filter="regular" class="${activeSatelliteFilter === 'regular' ? 'is-active' : ''}">${t('regular')}</button>
            <button type="button" data-sat-filter="irregular" class="${activeSatelliteFilter === 'irregular' ? 'is-active' : ''}">${t('irregular')}</button>
          </div>
          <input type="search" id="moon-search-input" class="moon-search" placeholder="${t('moonSearch')}" value="${satelliteSearchQuery.replace(/"/g, '&quot;')}">
          <ul class="moon-list">
            ${filtered.slice(0, 60).map((s) => {
              const hasDetail = Boolean(satelliteDetails?.[s.code]);
              return `<li><button type="button" data-sat-code="${s.code}" class="moon-list-item ${s.code === activeSatelliteCode ? 'is-selected' : ''}">
                <span>${s.name}</span>
                <small>${hasDetail ? `${satelliteDetails[s.code].diameterKm.toLocaleString('ru-RU')} км` : `${Math.round(s.aKm).toLocaleString('ru-RU')} км`}</small>
              </button></li>`;
            }).join('')}
          </ul>
          ${filtered.length > 60 ? `<p class="control-help">Показаны первые 60 из ${filtered.length}. Уточните запрос в поиске.</p>` : ''}
        </div>`;
    }
  }

  factsPanel.innerHTML = `
    <p class="control-eyebrow">${planet.type.toUpperCase()}</p>
    <h2>${planet.name}</h2>
    ${renderInspectorTabs(activeInspectorTab, hasMoons)}
    ${bodyHtml}
    <p class="fact-sources">Физические данные: <a href="https://nssdc.gsfc.nasa.gov/planetary/factsheet/" target="_blank" rel="noopener noreferrer">NASA / NSSDC</a> · Элементы орбит: <a href="https://ssd.jpl.nasa.gov/planets/approx_pos.html" target="_blank" rel="noopener noreferrer">NASA / JPL</a>.</p>`;

  attachTabListeners(() => showPlanetFacts(planet));

  const loadBtn = document.getElementById('btn-load-planet-moons');
  if (loadBtn) {
    loadBtn.addEventListener('click', () => {
      const cb = document.querySelector(`#satellite-planet-toggles input[value="${planet.id}"]`);
      if (cb && !cb.checked) {
        cb.checked = true;
        cb.dispatchEvent(new Event('change'));
      }
    });
  }

  factsPanel.querySelectorAll('[data-sat-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeSatelliteFilter = btn.dataset.satFilter;
      applySatelliteFilters();
      showPlanetFacts(planet);
    });
  });

  const searchInput = document.getElementById('moon-search-input');
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      satelliteSearchQuery = searchInput.value;
      applySatelliteFilters();
      // Update list without stealing input focus
      const allForPlanet = satelliteRecords.filter((s) => s.planetId === planet.id);
      const q = satelliteSearchQuery.trim().toLowerCase();
      const filtered = allForPlanet.filter((s) => matchesSatelliteFilter(s) && (!q || s.name.toLowerCase().includes(q)));
      const ul = factsPanel.querySelector('.moon-list');
      if (ul) {
        ul.innerHTML = filtered.slice(0, 60).map((s) => {
          const hasDetail = Boolean(satelliteDetails?.[s.code]);
          return `<li><button type="button" data-sat-code="${s.code}" class="moon-list-item ${s.code === activeSatelliteCode ? 'is-selected' : ''}">
            <span>${s.name}</span>
            <small>${hasDetail ? `${satelliteDetails[s.code].diameterKm.toLocaleString('ru-RU')} км` : `${Math.round(s.aKm).toLocaleString('ru-RU')} км`}</small>
          </button></li>`;
        }).join('');
        attachMoonListClicks();
      }
    });
  }

  function attachMoonListClicks() {
    factsPanel.querySelectorAll('[data-sat-code]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const satObj = satelliteObjects.find((item) => item.satellite.code === btn.dataset.satCode);
        if (satObj) selectSatellite(satObj.satellite);
      });
    });
  }
  attachMoonListClicks();
}

function showSunFacts() {
  const sunData = window.OrbitMath.SUN_DATA;
  const bodyHtml = activeInspectorTab === 'story'
    ? `<div class="story-stack">
        <div><h4>Состав</h4><p>${sunData.composition}</p></div>
        <div><h4>Формирование</h4><p>${sunData.history}</p></div>
        <div><h4>Эволюция и будущее (модель)</h4><p>${sunData.future}</p></div>
      </div>`
    : `<dl>
        <div><dt>Тип</dt><dd>Жёлтый карлик (G2V)</dd></div>
        <div><dt>Возраст</dt><dd>${sunData.age}</dd></div>
        <div><dt>Диаметр</dt><dd>1 392 700 км (около 1,4 млн км)</dd></div>
        <div><dt>Фотосфера</dt><dd>Около 5 500 °C</dd></div>
        <div><dt>Ядро</dt><dd>Около 15 млн °C</dd></div>
        <div><dt>Светимость</dt><dd>${sunData.luminosity}</dd></div>
        <div><dt>Вращение</dt><dd>${sunData.rotation}</dd></div>
        <div><dt>Доля массы</dt><dd>Около 99,86% всей системы</dd></div>
      </dl>`;

  factsPanel.innerHTML = `
    <p class="control-eyebrow">ЗВЕЗДА · ЦЕНТР СОЛНЕЧНОЙ СИСТЕМЫ</p>
    <h2>Солнце</h2>
    ${renderInspectorTabs(activeInspectorTab === 'moons' ? 'specs' : activeInspectorTab, false)}
    ${bodyHtml}
    <p class="fact-sources">Источник: <a href="https://science.nasa.gov/sun/facts/" target="_blank" rel="noopener noreferrer">NASA — Our Sun: Facts</a>.</p>`;

  attachTabListeners(showSunFacts);
}

function showSatelliteFacts(satellite) {
  const details = satelliteDetails?.[satellite.code] ?? {};
  const host = window.OrbitMath.PLANETS.find((planet) => planet.id === satellite.planetId);
  factsPanel.innerHTML = `
    <div class="fact-breadcrumb">
      <button type="button" class="back-chip" id="btn-back-to-host">← ${host.name}</button>
      <span class="control-eyebrow">ЕСТЕСТВЕННЫЙ СПУТНИК</span>
    </div>
    <h2>${satellite.name}</h2>
    <dl>
      <div><dt>Диаметр</dt><dd>${details.diameterKm ? `${details.diameterKm.toLocaleString('ru-RU')} км` : 'нет данных'}</dd></div>
      <div><dt>Масса</dt><dd>${details.massKg ? `${details.massKg.toExponential(3).replace('.', ',')} кг` : 'нет данных'}</dd></div>
      <div><dt>Тип</dt><dd>${details.type || 'нет данных'}</dd></div>
      <div><dt>Большая полуось</dt><dd>${satellite.aKm.toLocaleString('ru-RU')} км</dd></div>
      <div><dt>Эксцентриситет</dt><dd>${satellite.eccentricity.toLocaleString('ru-RU', { minimumFractionDigits: 4, maximumFractionDigits: 4 })}</dd></div>
      <div><dt>Наклон орбиты</dt><dd>${satellite.inclination.toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}°</dd></div>
      <div><dt>Период обращения</dt><dd>${satellite.periodDays.toLocaleString('ru-RU')} суток</dd></div>
      <div><dt>Система отсчёта</dt><dd>${satellite.frame ?? 'J2000'}; ориентирование плоскости приближённое</dd></div>
      <div><dt>Модель</dt><dd>Средние элементы; взаимные возмущения не рассчитаны</dd></div>
    </dl>
    <p class="fact-sources">Источник орбит: <a href="https://ssd.jpl.nasa.gov/sats/elem/" target="_blank" rel="noopener noreferrer">NASA / JPL — средние элементы спутников</a>. Отсутствующие физические данные не оцениваются.</p>`;

  const backBtn = document.getElementById('btn-back-to-host');
  if (backBtn) {
    backBtn.addEventListener('click', () => {
      activeInspectorTab = 'moons';
      selectPlanet(host);
    });
  }
}

function setActiveNavButton(id) {
  document.querySelectorAll('[data-jump-body]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.jumpBody === id);
  });
}

function transitionTo(position, target = new THREE.Vector3(0, 0, 0), { resetUp = true } = {}) {
  if (resetUp) camera.up.set(0, 1, 0);
  cameraTransition = {
    start: performance.now(),
    duration: reducedMotion ? 0 : 480,
    fromPosition: camera.position.clone(),
    toPosition: position,
    fromTarget: controls.target.clone(),
    toTarget: target
  };
}

function selectSun() {
  activePlanetId = '';
  activeSatelliteCode = '';
  activeObjectKind = 'sun';
  setActiveNavButton('sun');
  for (const { orbit } of planetObjects.values()) orbit.material.opacity = 0.36;
  showSunFacts();
  const direction = camera.position.clone().sub(controls.target);
  if (direction.lengthSq() < 1e-6) direction.set(1, 0.55, 1);
  direction.normalize();
  transitionTo(direction.multiplyScalar(Math.max(solarRadius() * 5.2, 42)), new THREE.Vector3(0, 0, 0));
}

function selectPlanet(planet) {
  activePlanetId = planet.id;
  const aiLink = document.getElementById('btn-open-ai');
  if (aiLink) aiLink.href = `/ai/?planet=${encodeURIComponent(planet.id)}`;
  activeSatelliteCode = '';
  activeObjectKind = 'planet';
  setActiveNavButton(planet.id);
  for (const { orbit, planet: orbitPlanet } of planetObjects.values()) {
    orbit.material.opacity = orbitPlanet.id === activePlanetId ? 0.92 : 0.32;
  }
  applySatelliteFilters();
  showPlanetFacts(planet);

  const target = planetObjects.get(planet.id).group.position.clone();
  const direction = camera.position.clone().sub(controls.target);
  if (direction.lengthSq() < 1e-6) direction.set(1, 0.55, 1);
  direction.normalize();

  const ringRadius = planet.id === 'saturn'
    ? (SATURN_RING_OUTER_KM / AU_KM) * SCALE * Number(planetSizeInput.value)
    : 0;
  const focusDistance = Math.max(planetRadius(planet) * 5.8, ringRadius * 3.4, 0.32);
  const satelliteExtent = currentSatellitePlanet === planet.id && satelliteRecords
    ? satelliteRecords
      .filter((satellite) => satellite.planetId === planet.id)
      .reduce((extent, satellite) => Math.max(extent, satelliteDisplayExtent(satellite)), 0)
    : 0;

  transitionTo(
    target.clone().add(direction.multiplyScalar(Math.max(focusDistance, satelliteExtent * 1.9))),
    target
  );
}

function selectSatellite(satellite) {
  const satObj = satelliteObjects.find((item) => item.satellite.code === satellite.code);
  if (!satObj) return;
  activePlanetId = satellite.planetId;
  activeSatelliteCode = satellite.code;
  activeObjectKind = 'satellite';
  setActiveNavButton(satellite.planetId);
  applySatelliteFilters();
  showSatelliteFacts(satellite);

  const target = satObj.mesh.position.clone();
  const direction = camera.position.clone().sub(controls.target);
  if (direction.lengthSq() < 1e-6) direction.set(1, 0.45, 1);
  direction.normalize();
  const r = satObj.mesh.scale.x || 0.05;
  const focusDistance = Math.max(r * 7.5, 0.16);
  transitionTo(target.clone().add(direction.multiplyScalar(focusDistance)), target);
}

function applyCosmicEpoch(epochId) {
  activeEpochId = epochId;
  const epoch = window.OrbitMath.COSMIC_EPOCHS.find((item) => item.id === epochId);
  if (!epoch) return;

  if (sceneEpochLabel) sceneEpochLabel.textContent = epoch.label;
  document.querySelectorAll('[data-epoch-id]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.epochId === epochId);
    btn.setAttribute('aria-pressed', String(btn.dataset.epochId === epochId));
  });

  // Update Sun visual appearance
  const isRedGiant = epoch.id === 'red_giant';
  sunSystem.uniforms.uRedGiantMix.value = isRedGiant ? 1.0 : 0.0;
  sunSystem.coronaMaterial.color.set(isRedGiant ? '#FF6A38' : (epoch.id === 'nebula' ? '#F3AE6B' : '#FFD79C'));
  sunlight.color.set(isRedGiant ? '#FF9868' : '#FFF3D6');
  sunlight.intensity = epoch.id === 'warming' ? 3.2 : (isRedGiant ? 3.6 : 2.85);

  // Show swirling disk in nebula/protoplanetary epochs
  epochVisuals.group.visible = epoch.id === 'nebula' || epoch.id === 'protoplanetary';
  epochVisuals.diskMat.opacity = epoch.id === 'nebula' ? 0.85 : 0.45;

  // Hide Mercury/Venus inside Red Giant envelope
  const mercuryEntry = planetObjects.get('mercury');
  const venusEntry = planetObjects.get('venus');
  if (mercuryEntry) mercuryEntry.group.visible = !isRedGiant && epoch.id !== 'nebula';
  if (venusEntry) venusEntry.group.visible = !isRedGiant && epoch.id !== 'nebula';
  for (const [id, entry] of planetObjects.entries()) {
    if (id !== 'mercury' && id !== 'venus') {
      entry.group.visible = epoch.id !== 'nebula';
    }
    entry.orbit.visible = showOrbits && entry.group.visible;
  }

  updatePlanetSize();

  const epochSummaryBox = document.getElementById('epoch-info-card');
  if (epochSummaryBox) {
    epochSummaryBox.innerHTML = `
      <div class="epoch-card-head">
        <span class="epoch-badge ${epoch.isProjection ? 'is-model' : 'is-observed'}">${epoch.badge}</span>
        <strong>${epoch.label}</strong>
      </div>
      <h3>${epoch.title}</h3>
      <p>${epoch.summary}</p>
      <ul>${epoch.facts.map((f) => `<li>${f}</li>`).join('')}</ul>
      <p class="fact-sources">${epoch.source}</p>`;
  }
}

function renderEpochBar() {
  const host = document.getElementById('epoch-timeline-track');
  if (!host) return;
  host.innerHTML = window.OrbitMath.COSMIC_EPOCHS.map((epoch) => `
    <button type="button" class="epoch-step ${epoch.id === activeEpochId ? 'is-active' : ''}" data-epoch-id="${epoch.id}" aria-pressed="${epoch.id === activeEpochId}">
      <span class="epoch-dot"></span>
      <strong>${epoch.label}</strong>
      <small>${epoch.shortTitle}</small>
    </button>`).join('');
  host.querySelectorAll('[data-epoch-id]').forEach((btn) => {
    btn.addEventListener('click', () => applyCosmicEpoch(btn.dataset.epochId));
  });
}

function renderQuickJumpBar() {
  const host = document.getElementById('quick-jump-bar');
  if (!host) return;
  const items = [
    { id: 'sun', name: 'Солнце', color: '#E6A45B' },
    ...window.OrbitMath.PLANETS.map((p) => ({ id: p.id, name: p.name, color: p.color }))
  ];
  host.innerHTML = items.map((item) => `
    <button type="button" class="jump-pill" data-jump-body="${item.id}" style="--dot-color: ${item.color}">
      <span class="jump-dot"></span>${item.name}
    </button>`).join('');
  host.querySelectorAll('[data-jump-body]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.jumpBody === 'sun') {
        selectSun();
      } else {
        const p = window.OrbitMath.PLANETS.find((item) => item.id === btn.dataset.jumpBody);
        if (p) selectPlanet(p);
      }
    });
  });
}

function resizeScene() {
  const width = Math.max(1, sceneHost.clientWidth);
  const height = Math.max(1, sceneHost.clientHeight);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
  labelRenderer.setSize(width, height);
}

function layoutPlanetLabels() {
  if (!showLabels) return;
  const placed = [];
  planetLabelElements.forEach((label) => {
    label.style.translate = '0 0';
    // Skip collision shifting for focused planet so label stays anchored on it
    if (label.dataset.planet === activePlanetId) {
      const b = label.getBoundingClientRect();
      if (b.width && b.height) placed.push(b);
      return;
    }
    let bounds = label.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    let offset = 0;
    while (placed.some((other) =>
      bounds.left < other.right + 4 &&
      bounds.right + 4 > other.left &&
      bounds.top < other.bottom + 4 &&
      bounds.bottom + 4 > other.top
    ) && offset < 96) {
      offset += 18;
      label.style.translate = `0 ${offset}px`;
      bounds = label.getBoundingClientRect();
    }
    placed.push(bounds);
  });
}

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.1, Math.max(0, (now - lastFrameTime) / 1000));
  lastFrameTime = now;

  // Animate Sun plasma & Earth/Venus clouds smoothly
  sunSystem.uniforms.uTime.value = now * 0.001;
  if (!reducedMotion) {
    sunSystem.mesh.rotation.y += dt * 0.05;
    const earth = planetObjects.get('earth');
    if (earth?.cloudMesh) earth.cloudMesh.rotation.z += dt * 0.018;
    const venus = planetObjects.get('venus');
    if (venus?.cloudMesh) venus.cloudMesh.rotation.z -= dt * 0.032;
    if (epochVisuals.group.visible) epochVisuals.diskPoints.rotation.y += dt * 0.04;
  }

  // Time simulation playback
  if (isPlaying && activeEpochId === 'present') {
    currentJulianDay += dt * simDaysPerSecond;
    const clampedISO = julianDayToISODate(currentJulianDay);
    if (clampedISO >= dateInput.min && clampedISO <= dateInput.max) {
      currentDate = clampedISO;
      dateInput.value = clampedISO;
      sceneDateLabel.textContent = clampedISO;
    }
    updatePlanetPositionsAndSpins(currentJulianDay, { refreshOrbits: false });
  }

  if (cameraTransition) {
    const elapsed = now - cameraTransition.start;
    const fraction = cameraTransition.duration === 0 ? 1 : Math.min(1, elapsed / cameraTransition.duration);
    const eased = fraction * fraction * (3 - 2 * fraction);
    camera.position.lerpVectors(cameraTransition.fromPosition, cameraTransition.toPosition, eased);
    controls.target.lerpVectors(cameraTransition.fromTarget, cameraTransition.toTarget, eased);
    if (fraction === 1) cameraTransition = null;
  }

  controls.update();
  updateSatelliteMarkerSizes();
  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
  if (Math.floor(now / 160) !== Math.floor((now - 16) / 160)) layoutPlanetLabels();
}

function onSceneClick(event) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObjects(clickableObjects, false)[0];
  if (!hit) return;
  if (hit.object.userData.satellite) selectSatellite(hit.object.userData.satellite);
  else if (hit.object === sunSystem.mesh) selectSun();
  else if (hit.object.userData.planet) selectPlanet(hit.object.userData.planet);
}

// Encyclopedia Overlay
function initEncyclopediaModal() {
  const modal = document.getElementById('encyclopedia-modal');
  const openBtn = document.getElementById('btn-open-encyclopedia');
  const closeBtn = document.getElementById('btn-close-encyclopedia');
  const navHost = document.getElementById('encyclopedia-nav');
  const bodyHost = document.getElementById('encyclopedia-body');
  if (!modal || !navHost || !bodyHost || !window.SolarEncyclopedia) return;

  const sections = window.SolarEncyclopedia.ENCYCLOPEDIA_SECTIONS;
  let activeSectionId = sections[0].id;

  const renderSection = (sectionId) => {
    activeSectionId = sectionId;
    const sec = sections.find((s) => s.id === sectionId) || sections[0];
    navHost.querySelectorAll('button').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.secId === sec.id);
    });
    bodyHost.innerHTML = `
      <p class="control-eyebrow">${sec.number} · ${sec.era.toUpperCase()}</p>
      <h2>${sec.title}</h2>
      <p class="encyclopedia-lead">${sec.summary}</p>
      <div class="encyclopedia-blocks">
        ${sec.blocks.map((b) => `<article class="encyc-card"><h3>${b.heading}</h3><p>${b.text}</p></article>`).join('')}
      </div>
      <p class="fact-sources">Источники: ${sec.sources.map((s) => `<a href="${s.url}" target="_blank" rel="noopener noreferrer">${s.label}</a>`).join(' · ')}</p>`;
  };

  navHost.innerHTML = sections.map((sec) => `
    <button type="button" data-sec-id="${sec.id}"><span>${sec.number}</span>${sec.title}</button>
  `).join('');
  navHost.querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('click', () => renderSection(btn.dataset.secId));
  });
  renderSection(activeSectionId);

  const openModal = (sectionId) => {
    if (sectionId) renderSection(sectionId);
    modal.hidden = false;
    document.body.classList.add('modal-open');
  };
  const closeModal = () => {
    modal.hidden = true;
    document.body.classList.remove('modal-open');
  };

  openBtn?.addEventListener('click', () => openModal());
  closeBtn?.addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.hidden) closeModal();
  });
}

// Initialize scene
createSkyAndStars();
createConstellations();
createBelts();
window.OrbitMath.PLANETS.forEach(createPlanet);
renderPlanetToggles();
renderQuickJumpBar();
renderEpochBar();
initEncyclopediaModal();
updatePlanetSize();
updatePlanetPositionsAndSpins(currentJulianDay, { refreshOrbits: true });
applyCosmicEpoch('present');
rebuildClickableObjects();
resizeScene();
new ResizeObserver(resizeScene).observe(sceneHost);

renderer.domElement.addEventListener('click', onSceneClick);

dateInput.addEventListener('change', () => {
  if (!dateInput.value || dateInput.value < dateInput.min || dateInput.value > dateInput.max) return;
  currentDate = dateInput.value;
  currentJulianDay = window.OrbitMath.julianDay(currentDate);
  sceneDateLabel.textContent = currentDate;
  updatePlanetPositionsAndSpins(currentJulianDay, { refreshOrbits: true });
  if (activeObjectKind === 'planet' && activePlanetId) {
    showPlanetFacts(window.OrbitMath.PLANETS.find((p) => p.id === activePlanetId));
  }
});

planetSizeInput.addEventListener('input', updatePlanetSize);

// Simulation Play/Pause & Speed
const playBtn = document.getElementById('sim-play-toggle');
const speedSelect = document.getElementById('sim-speed');
const todayBtn = document.getElementById('sim-today');

playBtn?.addEventListener('click', () => {
  if (activeEpochId !== 'present') applyCosmicEpoch('present');
  isPlaying = !isPlaying;
  playBtn.textContent = isPlaying ? t('pause') : t('play');
  playBtn.setAttribute('aria-pressed', String(isPlaying));
});
speedSelect?.addEventListener('change', () => {
  simDaysPerSecond = Number(speedSelect.value) || 10;
});
todayBtn?.addEventListener('click', () => {
  isPlaying = false;
  if (playBtn) {
    playBtn.textContent = t('play');
    playBtn.setAttribute('aria-pressed', 'false');
  }
  currentDate = todayISO;
  currentJulianDay = window.OrbitMath.julianDay(todayISO);
  dateInput.value = todayISO;
  sceneDateLabel.textContent = todayISO;
  applyCosmicEpoch('present');
  updatePlanetPositionsAndSpins(currentJulianDay, { refreshOrbits: true });
});

// Scene layer toggles
document.getElementById('toggle-orbits')?.addEventListener('change', (e) => {
  showOrbits = e.target.checked;
  for (const entry of planetObjects.values()) entry.orbit.visible = showOrbits && entry.group.visible;
  applySatelliteFilters();
});
document.getElementById('toggle-belts')?.addEventListener('change', (e) => {
  showBelts = e.target.checked;
  if (beltsGroup) beltsGroup.visible = showBelts;
});
document.getElementById('toggle-constellations')?.addEventListener('change', (e) => {
  showConstellations = e.target.checked;
  if (constellationsGroup) constellationsGroup.visible = showConstellations;
});
document.getElementById('toggle-labels')?.addEventListener('change', (e) => {
  showLabels = e.target.checked;
  labelRenderer.domElement.style.display = showLabels ? 'block' : 'none';
});

// Camera Presets
document.querySelectorAll('[data-view]').forEach((button) => {
  button.addEventListener('click', () => {
    document.querySelectorAll('[data-view]').forEach((preset) => {
      preset.setAttribute('aria-pressed', String(preset === button));
    });
    const viewName = button.dataset.view;
    if (viewName === 'reset') {
      activeObjectKind = 'overview';
      activePlanetId = '';
      activeSatelliteCode = '';
      setActiveNavButton('');
      for (const { orbit } of planetObjects.values()) orbit.material.opacity = 0.56;
    }
    if (viewName === 'top') {
      camera.up.set(0, 0, -1);
      transitionTo(new THREE.Vector3(0, 2100, 0.1), new THREE.Vector3(0, 0, 0), { resetUp: false });
      return;
    }
    const views = {
      side: new THREE.Vector3(2100, 35, 0),
      angle: new THREE.Vector3(1450, 1080, 1650),
      reset: initialCameraPosition.clone()
    };
    transitionTo(views[viewName], new THREE.Vector3(0, 0, 0), { resetUp: true });
  });
});

window.addEventListener('error', (event) => {
  if (event.error) console.error('Ошибка 3D-модели Солнечной системы.', event.error);
});

requestAnimationFrame(animate);
