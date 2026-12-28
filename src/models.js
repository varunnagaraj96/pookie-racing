import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const BASE = (import.meta.env.BASE_URL || './').replace(/\/+$/, '') + '/assets/models/';

const MODEL_PATHS = {
  table: 'WoodenTable_01/WoodenTable_01.gltf',
  chair: 'WoodenChair_01/WoodenChair_01.gltf',
  sofa: 'Sofa_01/Sofa_01.gltf',
  rockingchair: 'Rockingchair_01/Rockingchair_01.gltf',
  shelf: 'Shelf_01/Shelf_01.gltf',
  plant: 'potted_plant_01/potted_plant_01.gltf',
  elephant: 'carved_wooden_elephant/carved_wooden_elephant.gltf',
  apple: 'food_apple_01/food_apple_01.gltf',
  wetfloor: 'WetFloorSign_01/WetFloorSign_01.gltf',
  gnome: 'garden_gnome/garden_gnome.gltf',
  books: 'book_encyclopedia_set_01/book_encyclopedia_set_01.gltf',
  frame: 'hanging_picture_frame_01/hanging_picture_frame_01.gltf',
  toycar: 'ToyCar.glb',
  duck: 'Duck.glb',
  mother: 'Michelle.glb'
};

const loader = new GLTFLoader();
const cache = new Map();
const pending = new Map();
let allReadyPromise = null;

function prepareScene(root, isSkinned = false) {
  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = isSkinned;
      obj.receiveShadow = true;
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if ('envMapIntensity' in m) m.envMapIntensity = 1.05;
          if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
          m.needsUpdate = true;
        }
      }
      if (isSkinned) {
        obj.frustumCulled = false;
      }
    }
  });
}

function normalizeStatic(scene) {
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  const wrapper = new THREE.Group();
  scene.position.set(-center.x, -box.min.y, -center.z);
  wrapper.add(scene);
  wrapper.userData.size = size;
  return wrapper;
}

export function loadModel(key) {
  if (cache.has(key)) return Promise.resolve(cache.get(key));
  if (pending.has(key)) return pending.get(key);
  const rel = MODEL_PATHS[key];
  if (!rel) return Promise.resolve(null);

  const isSkinned = key === 'mother';
  const p = new Promise((resolve) => {
    loader.load(
      BASE + rel,
      (gltf) => {
        if (key === 'toycar') {
          const toRemove = [];
          gltf.scene.traverse((o) => {
            if (o.isMesh && /fabric|cloth|drape/i.test(o.name)) toRemove.push(o);
          });
          for (const r of toRemove) r.parent?.remove(r);
        }
        prepareScene(gltf.scene, isSkinned);
        const entry = isSkinned
          ? { scene: gltf.scene, animations: gltf.animations || [], isSkinned: true }
          : { scene: normalizeStatic(gltf.scene), animations: gltf.animations || [], isSkinned: false };
        cache.set(key, entry);
        resolve(entry);
      },
      undefined,
      (err) => {
        console.warn('[models] failed to load', key, err);
        resolve(null);
      }
    );
  });
  pending.set(key, p);
  return p;
}

export function preloadAllModels() {
  if (!allReadyPromise) {
    allReadyPromise = Promise.all(Object.keys(MODEL_PATHS).map((k) => loadModel(k)));
  }
  return allReadyPromise;
}

export function getModelSync(key) {
  return cache.get(key) || null;
}

/**
 * Clone a static model normalized so its base sits at y=0, scaled to targetHeight.
 */
export function cloneModelScaled(key, targetHeight) {
  const entry = cache.get(key);
  if (!entry) return null;
  const clone = entry.scene.clone(true);
  const sz = entry.scene.userData.size;
  if (sz && sz.y > 0.0001 && targetHeight) {
    const s = targetHeight / sz.y;
    clone.scale.setScalar(s);
  }
  return clone;
}

/**
 * Clone the rigged humanoid Mother (Michelle.glb) with intact Skeleton.
 */
export function cloneSkinnedModel(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  const clone = SkeletonUtils.clone(entry.scene);
  clone.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      o.frustumCulled = false;
    }
  });
  return { scene: clone, animations: entry.animations };
}
