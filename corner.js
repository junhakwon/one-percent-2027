// The realistic corner: a one-piece skinned golden retriever with shell fur, a baked bed + bookshelf, and a ball to fetch.
// Models come from tools/blender/dog_skin.py and corner.py. If a file fails to load, the simple built-in shapes simply stay.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const RAPIER_URL = 'https://cdn.jsdelivr.net/npm/@dimforge/rapier3d-compat@0.21.0/dist/rapier.mjs';
const SHELLS = 20, EYE_Y = .035, EYE_X = .043, EYE_R = .014, EYE_Z = .0909; // big puppy eyes; EYE_Z = the fur surface in front of them (dog_skin.py prints it)
const reflect = []; // materials that mirror the room softly; dimmed together with the office lights
let envTex = null;
function env(renderer) { if (!envTex) { const p = new THREE.PMREMGenerator(renderer), r = new RoomEnvironment(renderer); envTex = p.fromScene(r, .04).texture; p.dispose(); } return envTex; }
function shiny(m, k, renderer) { m.envMap = env(renderer); m.envMapIntensity = k; m.userData.env = k; reflect.push(m); return m; }

/* ---------- dog ---------- */
// one texel cell = one tuft: r = how high it grows, g = its own tint
const strands = (() => { const n = 256, q = 52, cell = n / q, d = new Uint8Array(n * n * 4), pt = Array.from({ length: q * q }, () => [Math.random(), Math.random(), .4 + Math.random() * .6, Math.random()]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const cx = Math.floor(x / cell), cy = Math.floor(y / cell); let best = 9, hit = pt[0];   // nearest of the randomly placed tufts around
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const p = pt[((cy + j + q) % q) * q + (cx + i + q) % q], e = Math.hypot(cx + i + p[0] - x / cell, cy + j + p[1] - y / cell); if (e < best) { best = e; hit = p; } }
    const k = (y * n + x) * 4; d[k] = 255 * hit[2] * Math.max(0, 1 - best * best * 1.5); d[k + 1] = 255 * hit[3]; d[k + 3] = 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; })();
const U = { n: { value: 8 }, map: { value: strands }, root: { value: .8 } };
function furMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78, side: THREE.FrontSide });
  m.onBeforeCompile = s => { s.uniforms.furN = U.n; s.uniforms.furMap = U.map;
    s.vertexShader = '#ifndef USE_UV1\nattribute vec2 uv1;\n#endif\nattribute float shell; uniform float furN; varying float vH; varying vec2 vS;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vH = (shell + 1.) / furN; vS = uv * 4.6; float fl = uv1.x / 20.;
      vec3 comb = vec3(0., -.55, -.85); comb -= normal * dot(comb, normal);   // hair lies back and down
      transformed += normal * fl * vH * (1. - .3 * vH) + comb * fl * vH * vH * 1.25; if (fl < .003) transformed -= normal * .004;`);
    s.fragmentShader = 'uniform sampler2D furMap; varying float vH; varying vec2 vS;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec4 tuft = texture2D(furMap, vS); if (tuft.r < vH * .92) discard;
      float clump = texture2D(furMap, vS * .13).g;
      diffuseColor.rgb *= mix(.62, 1.16, vH) * (.86 + .2 * tuft.g + .1 * clump);`); };
  return m;
}
/* The skin is weighted to bones named after the rig's groups. The groups themselves are the bones, so every existing pose drives it. */
export function dressDog(o) {
  const { gltf, renderer, dog: D, S0, bones, hide, eyes, isLite } = o;
  gltf.load('models/dog_skin.glb', g => { let src = null; g.scene.traverse(x => { if (x.isSkinnedMesh) src = x; }); if (!src) return;
    const rib = new THREE.Group(); rib.position.set(0, .04, .2); D.spine.add(rib); D.bodyM = rib; const map = { ...bones, rib };
    const list = src.skeleton.bones.map(b => map[b.name]); if (list.some(b => !b)) { console.warn('dog skin: unknown bone'); rib.removeFromParent(); return; }
    // strike the pose the model was sculpted in, bind, then give every joint back what it was doing
    const joints = [D.root, D.rollG, D.hipG, D.spine, D.head, D.jaw, D.neckG, ...D.ears, ...D.tail, ...[...D.FL, ...D.BL].flatMap(l => [l.g, l.k])], was = joints.map(j => [j.position.clone(), j.quaternion.clone(), j.scale.clone()]);
    for (const j of joints) { j.rotation.set(0, 0, 0); j.scale.set(1, 1, 1); } D.root.position.set(0, 0, 0); D.rollG.position.set(0, 0, 0); D.hipG.position.set(0, S0.hipY, -.2); D.head.position.set(0, .25, .5);
    D.ears.forEach((e, i) => e.rotation.z = (i ? 1 : -1) * .22); D.tail.forEach((t, i) => t.rotation.x = i ? .22 : S0.tailUp); D.aimNeck();
    D.root.updateMatrixWorld(true);
    const skel = new THREE.Skeleton(list), I = new THREE.Matrix4(), geo = src.geometry;
    const skinMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 });
    // the darkest skin (nose leather, lips, eye rims) is wet and glossy; the coat stays matte
    skinMat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor *= mix(.28, 1., smoothstep(.008, .05, dot(vColor.rgb, vec3(.333))));'); };
    const skin = new THREE.SkinnedMesh(geo, skinMat), ig = new THREE.InstancedBufferGeometry(); ig.index = geo.index; for (const k in geo.attributes) ig.setAttribute(k, geo.attributes[k]);
    ig.setAttribute('shell', new THREE.InstancedBufferAttribute(Float32Array.from({ length: SHELLS }, (_, i) => i), 1)); ig.instanceCount = 8;
    const fur = new THREE.SkinnedMesh(ig, furMaterial());
    for (const m of [skin, fur]) { m.frustumCulled = false; m.raycast = () => { }; D.root.add(m); m.updateMatrixWorld(true); m.bind(skel, I); } // taps still hit the simple shapes underneath
    skin.castShadow = !isLite(); skin.receiveShadow = fur.receiveShadow = true;
    joints.forEach((j, i) => { j.position.copy(was[i][0]); j.quaternion.copy(was[i][1]); j.scale.copy(was[i][2]); });
    for (const h of hide) h.visible = false;
    // a real retriever eye: dark pupil in a warm brown iris (vertex colours by angle from the front), a black pigmented rim, and an
    // upper lid over the top of the eye — the lid is what turns a staring bead into a gentle look. One soft catchlight.
    const glint = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, transparent: true, opacity: .85 });
    const rimM = new THREE.MeshStandardMaterial({ color: 0x140c07, roughness: .55 }), lidM = new THREE.MeshStandardMaterial({ color: 0x1c130c, roughness: .6 });
    const eyeGeo = (() => { const g = new THREE.SphereGeometry(EYE_R, 48, 32), P = g.attributes.position, c = new Float32Array(P.count * 3), col = new THREE.Color(), pupil = new THREE.Color(0x0a0604), iris = new THREE.Color(0x3d2614), irisO = new THREE.Color(0x24160c), rim = new THREE.Color(0x120a06);
      for (let i = 0; i < P.count; i++) { const k = P.getZ(i) / EYE_R; if (k > .93) col.copy(pupil); else if (k > .88) col.copy(pupil).lerp(iris, (.93 - k) / .05); else if (k > .62) col.copy(iris).lerp(irisO, (.88 - k) / .26); else col.copy(rim); col.toArray(c, i * 3); }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g.scale(1, .78, 1); })();
    const lidGeo = new THREE.SphereGeometry(EYE_R * 1.07, 32, 10, 0, Math.PI * 2, 0, Math.PI * .24).scale(1, .78, 1), rimGeo = new THREE.TorusGeometry(EYE_R * .74, EYE_R * .08, 6, 36);
    eyes.forEach((e, i) => { const s = i ? 1 : -1; e.geometry = eyeGeo; e.material = shiny(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .38, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -60 }), .1, renderer); /* wins over the fur right at the socket edge */ e.position.set(s * EYE_X, EYE_Y, EYE_Z - EYE_R * .22); e.rotation.set(-.6, s * .16, 0, 'YXZ'); e.scale.set(1.04, .95, .72); /* tilted up toward the usual top-down camera; outer corners a touch low = soft, not angry */ /* set INTO the socket: only a shallow almond cap shows, not a ball */ /* looks a little up: the camera is nearly always above the dog */
            const rim = new THREE.Mesh(rimGeo, rimM); rim.position.z = EYE_R * .7; e.add(rim);
      const g1 = new THREE.Mesh(new THREE.SphereGeometry(EYE_R * .15, 10, 8), glint); g1.position.set(EYE_R * .22, EYE_R * .2, EYE_R * .95); g1.scale.set(.7, .9, .5); e.add(g1); });
    D.fur = fur; D.skin = skin; const p = new THREE.Vector3();
    D.furTick = cam => { const l = isLite(); fur.visible = !l; skinMat.color.setScalar(l ? 1 : U.root.value); if (l) return;
      const d = cam.position.distanceTo(D.root.getWorldPosition(p)), n = d < 2.6 ? 20 : d < 4.5 ? 14 : d < 7.5 ? 8 : 4; ig.instanceCount = n; U.n.value = n; };
  }, undefined, e => console.warn('model dog', e));
}

/* ---------- bed + bookshelf ---------- */
export function dressFurniture({ gltf, renderer, scene, bedG, bedOld, stand, keep, isLite, done }) {
  gltf.load('models/corner.glb', g => { const bed = g.scene.getObjectByName('cornerBed'), shelf = g.scene.getObjectByName('cornerShelf'); if (!bed || !shelf) return;
    const m = bed.material; if (m.map) m.map.anisotropy = 8; m.aoMapIntensity = 1; m.metalness = 0; shiny(m, .32, renderer); shelf.material = m;
    for (const x of [bed, shelf]) { x.castShadow = !isLite(); x.receiveShadow = true; }
    for (const x of bedOld) x.visible = false; for (const x of stand.children) if (x !== keep) x.visible = false;
    bedG.add(bed); stand.add(shelf);
    // the soft shadow each piece leaves on the floor; kept out of the furniture groups, whose bounds are the walking obstacles
    new THREE.TextureLoader().load('models/corner_floor.png', t => { [[stand, 0], [bedG, .5]].forEach(([at, u]) => { const pg = new THREE.PlaneGeometry(1.8, 1.8), uv = pg.attributes.uv; for (let i = 0; i < 4; i++) uv.setX(i, u + uv.getX(i) * .5);
      const p = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ map: t, color: 0x1a1420, transparent: true, opacity: .8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); p.rotation.x = -Math.PI / 2; p.position.set(at.position.x, .0235, at.position.z); p.renderOrder = 1; scene.add(p); }); });
    done && done();
  }, undefined, e => console.warn('model corner', e));
}
export function cornerLight(k) { for (const m of reflect) m.envMapIntensity = m.userData.env * k; }

/* ---------- ball: real physics (Rapier), fetched only when the ball is first thrown ---------- */
export function makeBall({ scene, home, radius: R, apothem, obstacles, onBounce }) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#c9e23a'; x.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 5200; i++) { x.fillStyle = Math.random() < .5 ? 'rgba(120,150,10,.25)' : 'rgba(255,255,190,.25)'; x.fillRect(Math.random() * 256, Math.random() * 128, 1, 2); }
  x.strokeStyle = '#f8fafc'; x.lineWidth = 5; x.beginPath(); for (let i = 0; i <= 256; i += 2) x.lineTo(i, 64 + Math.sin(i / 256 * Math.PI * 4) * 34); x.stroke();
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(R, 24, 18), new THREE.MeshStandardMaterial({ map, roughness: .95 })); mesh.castShadow = mesh.receiveShadow = true; mesh.position.set(home[0], R + .02, home[1]); mesh.rotation.set(.4, .3, .9); scene.add(mesh);
  const hit = new THREE.Mesh(new THREE.SphereGeometry(R * 2.6, 8, 6), new THREE.MeshBasicMaterial({ visible: false })); mesh.add(hit); // easier to tap on a phone
  const B = { mesh, hit, state: 'rest', still: 0 }; let P = null, world = null, body = null, acc = 0, vy = 0, loading = null;
  const load = () => loading = loading || import(RAPIER_URL).then(async m => { P = m.default && m.default.init ? m.default : m; await P.init(); }).catch(e => { loading = null; throw e; });
  function build() { if (world) world.free(); world = new P.World({ x: 0, y: -9.81, z: 0 }); const box = (hx, hy, hz, px, py, pz, yaw = 0) => world.createCollider(P.ColliderDesc.cuboid(hx, hy, hz).setTranslation(px, py, pz).setRotation({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }).setRestitution(.5).setFriction(.8));
    box(12, .5, 12, 0, -.48, 0); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; box(4, 3, .2, Math.sin(a) * (apothem + .15), 3, Math.cos(a) * (apothem + .15), a); }
    for (const [x0, x1, z0, z1] of obstacles()) if (x1 > x0 && z1 > z0) box((x1 - x0) / 2, .6, (z1 - z0) / 2, (x0 + x1) / 2, .6, (z0 + z1) / 2);
    const p = mesh.position; body = world.createRigidBody(P.RigidBodyDesc.dynamic().setTranslation(p.x, Math.max(R + .021, p.y), p.z).setLinearDamping(.35).setAngularDamping(.6).setCcdEnabled(true)); world.createCollider(P.ColliderDesc.ball(R).setRestitution(.72).setFriction(.7).setMass(.06), body); acc = 0; vy = 0; B.still = 0; B.state = 'fly'; }
  B.throwTo = async (tx, tz) => { await load(); build(); const p = body.translation(), T = 1.05, dx = tx - p.x, dz = tz - p.z; body.setTranslation({ x: p.x, y: .75, z: p.z }, true); body.setLinvel({ x: dx / T * .8, y: 4.4, z: dz / T * .8 }, true); body.setAngvel({ x: 9, y: 2, z: -7 }, true); };
  B.drop = () => { build(); };
  B.take = () => { B.state = 'held'; };
  B.tick = dt => { if (B.state !== 'fly' || !body) return; acc = Math.min(acc + dt, .1);
    while (acc >= 1 / 60) { acc -= 1 / 60; world.step(); const v = body.linvel(); if (vy < -.9 && v.y > .2) onBounce(Math.min(1, -vy / 5)); vy = v.y; }
    const p = body.translation(), q = body.rotation(), v = body.linvel(); mesh.position.set(p.x, p.y, p.z); mesh.quaternion.set(q.x, q.y, q.z, q.w); B.still = Math.hypot(v.x, v.y, v.z) < .12 ? B.still + dt : 0; if (B.still > .5) B.state = 'rest'; };
  return B;
}

/* ---------- optional high quality: contact shadows between everything (N8AO), a little glow, smooth edges ---------- */
export async function highQuality({ renderer, scene, camera, hemi, sun }) {
  const [PP, { N8AOPostPass }] = await Promise.all([import('postprocessing'), import('n8ao')]);
  const gl2 = renderer.capabilities.isWebGL2, ms = gl2 ? Math.min(4, renderer.capabilities.maxSamples || 4) : 0;
  // real MSAA on the composer (crisp edges, like the normal view) instead of the softer SMAA-only path
  const c = new PP.EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: ms }), sz = new THREE.Vector2(); renderer.getSize(sz);
  c.addPass(new PP.RenderPass(scene, camera));
  const ao = new N8AOPostPass(scene, camera, sz.x, sz.y); Object.assign(ao.configuration, { aoRadius: .7, distanceFalloff: 1.0, intensity: 3.0, halfRes: false, gammaCorrection: false }); ao.setQualityMode('High'); c.addPass(ao);
  const fx = [new PP.BloomEffect({ intensity: .45, luminanceThreshold: 1.6, luminanceSmoothing: .3, mipmapBlur: true, radius: .7 }), new PP.ToneMappingEffect({ mode: PP.ToneMappingMode.ACES_FILMIC }), new PP.BrightnessContrastEffect({ brightness: .015, contrast: .09 }), new PP.HueSaturationEffect({ saturation: .1 }), new PP.VignetteEffect({ offset: .32, darkness: .38 })];
  if (!ms) fx.push(new PP.SMAAEffect());
  c.addPass(new PP.EffectPass(camera, ...fx));
  // the room itself: 4k soft-edged shadows (a global environment map was tried: it washed the whole room out)
  const keep = { env: scene.environment, hemi: hemi ? hemi.intensity : 0, map: sun ? sun.shadow.mapSize.x : 0, rad: sun ? sun.shadow.radius : 0, mats: [] };
  if (hemi) hemi.intensity = keep.hemi * .92;
  const shadowRes = n => { if (!sun) return; sun.shadow.mapSize.set(n, n); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } };
  if (sun) { shadowRes(4096); sun.shadow.radius = 3; }
  const restore = () => { scene.environment = keep.env; for (const [m, k] of keep.mats) m.envMapIntensity = k; if (hemi) hemi.intensity = keep.hemi; if (sun) { shadowRes(keep.map); sun.shadow.radius = keep.rad; } };
  const tm = renderer.toneMapping;
  // degrade(k): 1 = cheaper AO, 2 = no AO, 3 = 2k shadows; returns false when nothing is left to drop
  const degrade = k => { if (k === 1) { ao.setQualityMode('Medium'); ao.configuration.halfRes = true; return true; } if (k === 2) { ao.enabled = false; return true; } if (k === 3 && sun) { shadowRes(2048); return true; } return false; };
  return { render(dt) { renderer.toneMapping = THREE.NoToneMapping; c.render(dt); renderer.toneMapping = tm; }, size: (w, h) => c.setSize(w, h, false), dispose: () => { c.dispose(); restore(); }, degrade };
}
