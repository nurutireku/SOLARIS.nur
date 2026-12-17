import * as THREE from 'three';

export class AssetBank {
  constructor(staticBase, maxAnisotropy = 4) {
    this.staticBase = staticBase.endsWith('/') ? staticBase : `${staticBase}/`;
    this.maxAnisotropy = Math.min(maxAnisotropy, 8);
    this.loader = new THREE.TextureLoader();
    this.textureCache = new Map();
    this.meshCache = new Map();
  }

  url(relativePath) {
    return `${this.staticBase}${relativePath}`;
  }

  loadTexture(relativePath, { srgb = true, repeatX = true } = {}) {
    if (!relativePath) return Promise.resolve(null);
    const key = `${relativePath}|${srgb}|${repeatX}`;
    if (this.textureCache.has(key)) return this.textureCache.get(key);
    const promise = new Promise((resolve) => {
      this.loader.load(
        this.url(relativePath),
        (texture) => {
          texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
          texture.anisotropy = this.maxAnisotropy;
          texture.wrapS = repeatX ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
          texture.wrapT = THREE.ClampToEdgeWrapping;
          texture.needsUpdate = true;
          resolve(texture);
        },
        undefined,
        () => resolve(null)
      );
    });
    this.textureCache.set(key, promise);
    return promise;
  }

  async loadMeshBin(relativePath) {
    if (!relativePath) return null;
    if (this.meshCache.has(relativePath)) return this.meshCache.get(relativePath);
    const promise = (async () => {
      const response = await fetch(this.url(relativePath));
      if (!response.ok) return null;
      const buffer = await response.arrayBuffer();
      const header = new Uint32Array(buffer, 0, 2);
      const vCount = header[0];
      const iCount = header[1];
      let byteOffset = 8;
      const positions = new Float32Array(buffer, byteOffset, vCount * 3);
      byteOffset += vCount * 3 * 4;
      const normals = new Float32Array(buffer, byteOffset, vCount * 3);
      byteOffset += vCount * 3 * 4;
      const uvs = new Float32Array(buffer, byteOffset, vCount * 2);
      byteOffset += vCount * 2 * 4;
      const indices = new Uint32Array(buffer, byteOffset, iCount);

      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
      geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      geometry.setIndex(new THREE.BufferAttribute(indices, 1));
      // Align CMOD Y-up/Z-polar coordinates cleanly to our bodyFrame (+Z pole)
      geometry.rotateX(Math.PI / 2);
      geometry.computeBoundingSphere();
      return geometry;
    })();
    this.meshCache.set(relativePath, promise);
    return promise;
  }
}

/**
 * Generates a planar ring in the XY plane (normal +Z) with radial UVs:
 * u = 0 at innerRadius -> 1 at outerRadius, v = angle / 2pi.
 * This fixes Three.js RingGeometry's planar UVs so concentric planetary rings and gaps render accurately.
 */
export function createRadialRingGeometry(innerRadius, outerRadius, thetaSegments = 192, phiSegments = 2) {
  const geometry = new THREE.BufferGeometry();
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let p = 0; p <= phiSegments; p += 1) {
    const u = p / phiSegments;
    const radius = innerRadius + (outerRadius - innerRadius) * u;
    for (let t = 0; t <= thetaSegments; t += 1) {
      const v = t / thetaSegments;
      const angle = v * Math.PI * 2;
      positions.push(radius * Math.cos(angle), radius * Math.sin(angle), 0);
      normals.push(0, 0, 1);
      uvs.push(u, v);
    }
  }

  const stride = thetaSegments + 1;
  for (let p = 0; p < phiSegments; p += 1) {
    for (let t = 0; t < thetaSegments; t += 1) {
      const a = p * stride + t;
      const b = (p + 1) * stride + t;
      const c = (p + 1) * stride + (t + 1);
      const d = p * stride + (t + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

export function createAtmosphereShell(colorHex, { intensity = 0.72, power = 3.6, scale = 1.032 } = {}) {
  const geometry = new THREE.SphereGeometry(1, 48, 36);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uIntensity: { value: intensity },
      uPower: { value: power }
    },
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader: `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform vec3 uColor;
      uniform float uIntensity;
      uniform float uPower;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        #include <logdepthbuf_fragment>
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        vec3 normalDir = normalize(vWorldNormal);
        float rim = pow(clamp(1.0 - max(0.0, dot(normalDir, viewDir)), 0.0, 1.0), uPower);
        vec3 sunDir = normalize(-vWorldPos);
        float daySide = smoothstep(-0.35, 0.45, dot(normalDir, sunDir));
        float alpha = rim * uIntensity * mix(0.18, 1.0, daySide);
        gl_FragColor = vec4(uColor * (0.85 + 0.45 * daySide), alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.scale.setScalar(scale);
  mesh.raycast = () => {};
  return mesh;
}

export function createSunSystem(assets) {
  const group = new THREE.Group();

  const sunUniforms = {
    uMap: { value: null },
    uRedGiantMap: { value: null },
    uHasMap: { value: 0 },
    uHasRedGiantMap: { value: 0 },
    uTime: { value: 0 },
    uRedGiantMix: { value: 0 },
    uCoreColor: { value: new THREE.Color('#FFF4D2') },
    uEdgeColor: { value: new THREE.Color('#E88535') }
  };

  const sunMaterial = new THREE.ShaderMaterial({
    uniforms: sunUniforms,
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec2 vUv;
      varying vec3 vNormalObj;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vNormalObj = normalize(normalMatrix * normal);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPosition.xyz;
        gl_Position = projectionMatrix * mvPosition;
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader: `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform sampler2D uMap;
      uniform sampler2D uRedGiantMap;
      uniform float uHasMap;
      uniform float uHasRedGiantMap;
      uniform float uTime;
      uniform float uRedGiantMix;
      uniform vec3 uCoreColor;
      uniform vec3 uEdgeColor;
      varying vec2 vUv;
      varying vec3 vNormalObj;
      varying vec3 vViewPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        #include <logdepthbuf_fragment>
        vec2 uvScrollA = vec2(vUv.x + uTime * 0.008, vUv.y);
        vec2 uvScrollB = vec2(vUv.x - uTime * 0.005, vUv.y + sin(uTime * 0.25) * 0.005);

        vec3 baseTex = mix(uEdgeColor, uCoreColor, 0.65);
        if (uHasMap > 0.5) {
          vec3 t1 = texture2D(uMap, uvScrollA).rgb;
          vec3 t2 = texture2D(uMap, uvScrollB * 1.02).rgb;
          baseTex = mix(t1, t2, 0.35);
        }

        vec3 giantTex = vec3(0.95, 0.32, 0.12);
        if (uHasRedGiantMap > 0.5) {
          giantTex = texture2D(uRedGiantMap, uvScrollA).rgb;
        }

        float cells = noise(vUv * vec2(26.0, 13.0) + vec2(uTime * 0.35, -uTime * 0.18));
        vec3 surface = mix(baseTex, giantTex, uRedGiantMix);
        surface *= (0.92 + 0.22 * cells);

        float ndv = clamp(dot(normalize(vNormalObj), normalize(vViewPos)), 0.0, 1.0);
        float limb = pow(ndv, mix(0.42, 0.72, uRedGiantMix));
        vec3 limbTint = mix(vec3(1.0, 0.48, 0.14), vec3(0.85, 0.14, 0.05), uRedGiantMix);
        vec3 finalColor = mix(limbTint * 0.88, surface * 1.25, limb);
        gl_FragColor = vec4(finalColor, 1.0);
      }
    `
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), sunMaterial);
  mesh.name = 'Солнце';
  group.add(mesh);

  // Volumetric radial corona sprite
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = 256;
  glowCanvas.height = 256;
  const ctx = glowCanvas.getContext('2d');
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 128);
  grad.addColorStop(0.0, 'rgba(255, 246, 215, 0.95)');
  grad.addColorStop(0.18, 'rgba(255, 198, 118, 0.55)');
  grad.addColorStop(0.45, 'rgba(230, 132, 65, 0.18)');
  grad.addColorStop(1.0, 'rgba(230, 132, 65, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const coronaTex = new THREE.CanvasTexture(glowCanvas);
  coronaTex.colorSpace = THREE.SRGBColorSpace;

  const coronaMaterial = new THREE.SpriteMaterial({
    map: coronaTex,
    color: '#FFD79C',
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
    opacity: 0.42
  });
  const corona = new THREE.Sprite(coronaMaterial);
  corona.raycast = () => {};
  group.add(corona);

  assets.loadTexture('textures/planets/sun.jpg', { srgb: true }).then((tex) => {
    if (tex) {
      sunUniforms.uMap.value = tex;
      sunUniforms.uHasMap.value = 1;
    }
  });
  assets.loadTexture('textures/planets/sun_redgiant.jpg', { srgb: true }).then((tex) => {
    if (tex) {
      sunUniforms.uRedGiantMap.value = tex;
      sunUniforms.uHasRedGiantMap.value = 1;
    }
  });

  return {
    group,
    mesh,
    corona,
    coronaMaterial,
    uniforms: sunUniforms
  };
}

const PLANET_VISUAL_CONFIG = {
  mercury: {
    map: 'textures/planets/mercury.jpg',
    normal: 'textures/planets/mercury_normal.jpg',
    normalScale: 1.15,
    roughness: 0.92
  },
  venus: {
    map: 'textures/planets/venus_surface.jpg',
    normal: 'textures/planets/venus_normal.jpg',
    clouds: 'textures/planets/venus_atmosphere.jpg',
    cloudsOpaque: true,
    atmosphere: { color: '#E8B872', intensity: 0.72, power: 3.1, scale: 1.036 },
    normalScale: 0.75,
    roughness: 0.85
  },
  earth: {
    map: 'textures/planets/earth_day.jpg',
    normal: 'textures/planets/earth_normal.jpg',
    specular: 'textures/planets/earth_specular.jpg',
    lights: 'textures/planets/earth_lights.png',
    clouds: 'textures/planets/earth_clouds.png',
    cloudsOpaque: false,
    atmosphere: { color: '#5DA6F6', intensity: 0.86, power: 3.6, scale: 1.034 },
    normalScale: 0.9,
    roughness: 0.78
  },
  mars: {
    map: 'textures/planets/mars.jpg',
    normal: 'textures/planets/mars_normal.jpg',
    atmosphere: { color: '#DE855B', intensity: 0.42, power: 3.8, scale: 1.024 },
    normalScale: 1.1,
    roughness: 0.90
  },
  jupiter: {
    map: 'textures/planets/jupiter.jpg',
    rings: { texture: 'textures/planets/jupiter_rings.png', inner: 1.29, outer: 1.81, opacity: 0.18 },
    atmosphere: { color: '#E4C29B', intensity: 0.32, power: 4.2, scale: 1.022 },
    roughness: 0.65
  },
  saturn: {
    map: 'textures/planets/saturn.jpg',
    rings: { texture: 'textures/planets/saturn_ring.png', inner: 66900 / 58232, outer: 140220 / 58232, opacity: 0.95 },
    atmosphere: { color: '#E8D29B', intensity: 0.30, power: 4.3, scale: 1.022 },
    roughness: 0.68
  },
  uranus: {
    map: 'textures/planets/uranus.jpg',
    rings: { texture: 'textures/planets/uranus_rings.png', inner: 1.50, outer: 2.02, opacity: 0.46 },
    atmosphere: { color: '#8DE2DF', intensity: 0.50, power: 3.8, scale: 1.028 },
    roughness: 0.62
  },
  neptune: {
    map: 'textures/planets/neptune.jpg',
    rings: { texture: 'textures/planets/neptune_rings.png', inner: 1.69, outer: 2.54, opacity: 0.35 },
    atmosphere: { color: '#5A89EC', intensity: 0.55, power: 3.8, scale: 1.028 },
    roughness: 0.60
  }
};

export function createPlanetBody(planet, flattening, assets) {
  const cfg = PLANET_VISUAL_CONFIG[planet.id] || {};
  const oblateness = 1 - (flattening || 0);
  const sphereGeometry = new THREE.SphereGeometry(1, 64, 48);
  sphereGeometry.rotateX(Math.PI / 2);

  let material;
  const earthUniforms = {
    uSpecularMap: { value: null },
    uNightMap: { value: null },
    uHasSpecular: { value: 0 },
    uHasNight: { value: 0 }
  };

  if (planet.id === 'earth') {
    material = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.78,
      metalness: 0.04
    });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, earthUniforms);
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vEarthWorldPos;
          varying vec3 vEarthWorldNormal;`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vEarthWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
          vEarthWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform sampler2D uSpecularMap;
          uniform sampler2D uNightMap;
          uniform float uHasSpecular;
          uniform float uHasNight;
          varying vec3 vEarthWorldPos;
          varying vec3 vEarthWorldNormal;`
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
          #ifdef USE_MAP
            if (uHasSpecular > 0.5) {
              float oceanMask = texture2D(uSpecularMap, vMapUv).r;
              roughnessFactor = mix(0.88, 0.24, oceanMask);
            }
          #endif`
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          #ifdef USE_MAP
            if (uHasNight > 0.5) {
              vec3 sunDir = normalize(-vEarthWorldPos);
              float ndl = dot(normalize(vEarthWorldNormal), sunDir);
              float nightMask = smoothstep(0.10, -0.22, ndl);
              vec3 cityLights = texture2D(uNightMap, vMapUv).rgb;
              totalEmissiveRadiance += cityLights * nightMask * 1.4;
            }
          #endif`
        );
    };
  } else {
    material = new THREE.MeshStandardMaterial({
      color: planet.color,
      roughness: cfg.roughness ?? 0.78,
      metalness: 0.02
    });
  }

  const mesh = new THREE.Mesh(sphereGeometry, material);
  mesh.userData.planet = planet;
  mesh.userData.oblateness = oblateness;

  const spinGroup = new THREE.Group();
  spinGroup.add(mesh);

  // Progressive texture upgrades
  if (cfg.map) {
    assets.loadTexture(cfg.map, { srgb: true }).then((tex) => {
      if (!tex) return;
      material.map = tex;
      material.color.set('#ffffff');
      material.needsUpdate = true;
    });
  }
  if (cfg.normal) {
    assets.loadTexture(cfg.normal, { srgb: false }).then((tex) => {
      if (!tex) return;
      material.normalMap = tex;
      material.normalScale = new THREE.Vector2(cfg.normalScale ?? 0.85, cfg.normalScale ?? 0.85);
      material.needsUpdate = true;
    });
  }
  if (planet.id === 'earth') {
    assets.loadTexture(cfg.specular, { srgb: false }).then((tex) => {
      if (!tex) return;
      earthUniforms.uSpecularMap.value = tex;
      earthUniforms.uHasSpecular.value = 1;
    });
    assets.loadTexture(cfg.lights, { srgb: true }).then((tex) => {
      if (!tex) return;
      earthUniforms.uNightMap.value = tex;
      earthUniforms.uHasNight.value = 1;
    });
  }

  let cloudMesh = null;
  if (cfg.clouds) {
    const cloudGeo = new THREE.SphereGeometry(1, 48, 36);
    cloudGeo.rotateX(Math.PI / 2);
    const cloudMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: cfg.cloudsOpaque ? 0.90 : 0.84,
      depthWrite: !cfg.cloudsOpaque,
      roughness: 0.95,
      metalness: 0
    });
    cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
    cloudMesh.raycast = () => {};
    spinGroup.add(cloudMesh);
    assets.loadTexture(cfg.clouds, { srgb: true }).then((tex) => {
      if (!tex) return;
      cloudMat.map = tex;
      cloudMat.needsUpdate = true;
    });
  }

  let atmosphereMesh = null;
  if (cfg.atmosphere) {
    atmosphereMesh = createAtmosphereShell(cfg.atmosphere.color, cfg.atmosphere);
    spinGroup.add(atmosphereMesh);
  }

  let ringMesh = null;
  if (cfg.rings) {
    const ringGeo = createRadialRingGeometry(cfg.rings.inner, cfg.rings.outer, 220, 2);
    const ringMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: cfg.rings.opacity,
      roughness: 0.92,
      metalness: 0,
      depthWrite: false
    });
    ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.raycast = () => {};
    assets.loadTexture(cfg.rings.texture, { srgb: true, repeatX: false }).then((tex) => {
      if (!tex) return;
      ringMat.map = tex;
      ringMat.needsUpdate = true;
    });
  }

  return {
    spinGroup,
    mesh,
    cloudMesh,
    atmosphereMesh,
    ringMesh,
    oblateness,
    atmosphereScale: cfg.atmosphere?.scale ?? 1.03,
    cloudScale: cfg.cloudsOpaque ? 1.016 : 1.012
  };
}

export const MOON_TEXTURE_MAP = {
  '301': { map: 'textures/moons/301_moon.jpg', normal: 'textures/moons/301_moon_normal.jpg' },
  '401': { map: 'textures/moons/401_phobos.jpg', model: 'models/401_phobos.meshbin' },
  '402': { map: 'textures/moons/402_deimos.jpg', model: 'models/402_deimos.meshbin' },
  '501': { map: 'textures/moons/501_io.jpg' },
  '502': { map: 'textures/moons/502_europa.jpg' },
  '503': { map: 'textures/moons/503_ganymede.jpg' },
  '504': { map: 'textures/moons/504_callisto.jpg' },
  '505': { map: 'textures/moons/401_phobos.jpg', model: 'models/505_amalthea.meshbin' },
  '601': { map: 'textures/moons/601_mimas.jpg' },
  '602': { map: 'textures/moons/602_enceladus.jpg' },
  '603': { map: 'textures/moons/603_tethys.jpg' },
  '604': { map: 'textures/moons/604_dione.jpg' },
  '605': { map: 'textures/moons/605_rhea.jpg' },
  '606': { map: 'textures/moons/606_titan_clouds.jpg', atmosphere: '#E0A156' },
  '607': { map: 'textures/moons/607_hyperion.jpg', model: 'models/607_hyperion.meshbin' },
  '608': { map: 'textures/moons/608_iapetus.jpg' },
  '609': { map: 'textures/moons/609_phoebe.jpg' },
  '616': { map: 'textures/moons/609_phoebe.jpg', model: 'models/616_prometheus.meshbin' },
  '617': { map: 'textures/moons/609_phoebe.jpg', model: 'models/617_pandora.meshbin' },
  '701': { map: 'textures/moons/701_ariel.jpg' },
  '702': { map: 'textures/moons/702_umbriel.jpg' },
  '703': { map: 'textures/moons/703_titania.jpg' },
  '704': { map: 'textures/moons/704_oberon.jpg' },
  '705': { map: 'textures/moons/705_miranda.jpg' },
  '801': { map: 'textures/moons/801_triton.jpg', atmosphere: '#C9D8F0' }
};

function createIrregularAsteroidGeometry(seedCode) {
  let state = 1337;
  for (let i = 0; i < seedCode.length; i += 1) {
    state = (state * 33 + seedCode.charCodeAt(i)) >>> 0;
  }
  const rand = () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const geometry = new THREE.IcosahedronGeometry(1, 1);
  const pos = geometry.attributes.position;
  const ax = 0.72 + rand() * 0.45;
  const ay = 0.65 + rand() * 0.35;
  const az = 0.78 + rand() * 0.42;
  const phase1 = rand() * Math.PI * 2;
  const phase2 = rand() * Math.PI * 2;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const bump = 1 + 0.16 * Math.sin(x * 3.2 + phase1) * Math.cos(y * 2.8 + phase2) + 0.08 * Math.cos(z * 4.1);
    pos.setXYZ(i, x * ax * bump, y * ay * bump, z * az * bump);
  }
  geometry.computeVertexNormals();
  return geometry;
}

const sharedMoonSphereGeometry = new THREE.SphereGeometry(1, 28, 20);
sharedMoonSphereGeometry.rotateX(Math.PI / 2);

export function createMoonMesh(satellite, details, assets) {
  const moonSpec = MOON_TEXTURE_MAP[satellite.code];
  const type = details?.type ?? '';
  const isRetrograde = satellite.inclination > 90;
  const fallbackColor = type.includes('вулкан')
    ? '#EE9B54'
    : type.includes('атмосфер')
      ? '#DFAA6E'
      : details
        ? '#DCE8F7'
        : isRetrograde
          ? '#6E829E'
          : '#8CA7C9';

  const hasTexture = Boolean(moonSpec?.map);
  const material = hasTexture
    ? new THREE.MeshStandardMaterial({ color: fallbackColor, roughness: 0.88, metalness: 0.03 })
    : new THREE.MeshStandardMaterial({ color: fallbackColor, roughness: 0.92, metalness: 0.05 });

  // Use irregular polyhedron for small unmapped moons, sphere for large rounded moons, and upgrade to PDS .meshbin where available
  const initialGeometry = details ? sharedMoonSphereGeometry : createIrregularAsteroidGeometry(satellite.code);
  const mesh = new THREE.Mesh(initialGeometry, material);
  mesh.userData.satellite = satellite;
  mesh.userData.ownsGeometry = !details;

  if (moonSpec?.map) {
    assets.loadTexture(moonSpec.map, { srgb: true }).then((tex) => {
      if (!tex) return;
      material.map = tex;
      material.color.set('#ffffff');
      material.needsUpdate = true;
    });
  }
  if (moonSpec?.normal) {
    assets.loadTexture(moonSpec.normal, { srgb: false }).then((tex) => {
      if (!tex) return;
      material.normalMap = tex;
      material.normalScale = new THREE.Vector2(0.85, 0.85);
      material.needsUpdate = true;
    });
  }
  if (moonSpec?.model) {
    assets.loadMeshBin(moonSpec.model).then((geom) => {
      if (!geom) return;
      mesh.geometry = geom;
      mesh.userData.ownsGeometry = false; // cached in AssetBank
    });
  }
  if (moonSpec?.atmosphere) {
    const haze = createAtmosphereShell(moonSpec.atmosphere, { intensity: 0.58, power: 3.2, scale: 1.045 });
    mesh.add(haze);
  }

  return mesh;
}

export function createBeltInstancedMesh(count, innerAU, outerAU, scaleAU, thicknessAU, seed, colorHex) {
  let state = seed >>> 0;
  const rand = () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
  const geometry = new THREE.IcosahedronGeometry(1, 0);
  const material = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.92,
    metalness: 0.08
  });
  const instanced = new THREE.InstancedMesh(geometry, material, count);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  for (let i = 0; i < count; i += 1) {
    const r = (innerAU + (outerAU - innerAU) * rand()) * scaleAU;
    const angle = rand() * Math.PI * 2;
    const y = (rand() - 0.5) * thicknessAU * scaleAU * (0.4 + rand() * 0.8);
    dummy.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
    dummy.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
    const baseSize = (0.55 + rand() * 1.45) * (innerAU > 10 ? 1.85 : 0.72);
    dummy.scale.set(baseSize * (0.7 + rand() * 0.6), baseSize * (0.6 + rand() * 0.5), baseSize * (0.7 + rand() * 0.6));
    dummy.updateMatrix();
    instanced.setMatrixAt(i, dummy.matrix);
    color.set(colorHex).offsetHSL((rand() - 0.5) * 0.04, 0, (rand() - 0.5) * 0.16);
    instanced.setColorAt(i, color);
  }
  instanced.instanceMatrix.needsUpdate = true;
  if (instanced.instanceColor) instanced.instanceColor.needsUpdate = true;
  instanced.raycast = () => {};
  return instanced;
}

export function createEpochVisualGroup(scaleAU) {
  const group = new THREE.Group();
  group.visible = false;

  // Swirling accretion / molecular disk for -4.6 and -4.5 Gyr epochs
  const count = 2600;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  let state = 4600000;
  const rand = () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };

  const hotColor = new THREE.Color('#F29E52');
  const midColor = new THREE.Color('#8BA9D9');
  const coldColor = new THREE.Color('#3F5985');

  for (let i = 0; i < count; i += 1) {
    const t = Math.pow(rand(), 1.35);
    const radius = (0.25 + t * 34) * scaleAU;
    const angle = rand() * Math.PI * 2;
    const height = (rand() - 0.5) * (1.8 + t * 4.5) * scaleAU;
    positions[i * 3] = Math.cos(angle) * radius;
    positions[i * 3 + 1] = height;
    positions[i * 3 + 2] = Math.sin(angle) * radius;

    const c = radius < 4 * scaleAU
      ? hotColor.clone().lerp(midColor, radius / (4 * scaleAU))
      : midColor.clone().lerp(coldColor, Math.min(1, (radius - 4 * scaleAU) / (25 * scaleAU)));
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  const diskGeo = new THREE.BufferGeometry();
  diskGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  diskGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const diskMat = new THREE.PointsMaterial({
    size: 3.2,
    sizeAttenuation: false,
    vertexColors: true,
    transparent: true,
    opacity: 0.65,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const diskPoints = new THREE.Points(diskGeo, diskMat);
  diskPoints.raycast = () => {};
  group.add(diskPoints);

  return { group, diskPoints, diskMat };
}
