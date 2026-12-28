import * as THREE from 'three';
import { SWITCHES } from './switches.js';

// Formula-driven GPU-instanced particle pool (zero per-frame GC allocations)
export class ParticlePool {
  constructor(scene, maxCount = 1600) {
    this.maxCount = maxCount;
    this.cursor = 0;

    const geo = new THREE.IcosahedronGeometry(0.11, 0);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92
    });

    this.mesh = new THREE.InstancedMesh(geo, mat, maxCount);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);

    this.px = new Float32Array(maxCount);
    this.py = new Float32Array(maxCount);
    this.pz = new Float32Array(maxCount);
    this.vx = new Float32Array(maxCount);
    this.vy = new Float32Array(maxCount);
    this.vz = new Float32Array(maxCount);
    this.age = new Float32Array(maxCount);
    this.life = new Float32Array(maxCount);
    this.size = new Float32Array(maxCount);
    this.grav = new Float32Array(maxCount);

    this._dummy = new THREE.Object3D();
    this._color = new THREE.Color();

    // Initialize all hidden
    for (let i = 0; i < maxCount; i++) {
      this.age[i] = 999;
      this.life[i] = 1;
      this._dummy.scale.set(0, 0, 0);
      this._dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this._dummy.matrix);
      this.mesh.setColorAt(i, this._color.setHex(0xffffff));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  spawn(x, y, z, vx, vy, vz, colorHex, life = 0.7, size = 1.0, grav = 9.0) {
    if (!SWITCHES.particles) return;
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.maxCount;
    this.px[i] = x;
    this.py[i] = y;
    this.pz[i] = z;
    this.vx[i] = vx;
    this.vy[i] = vy;
    this.vz[i] = vz;
    this.age[i] = 0;
    this.life[i] = life;
    this.size[i] = size;
    this.grav[i] = grav;
    this._color.setHex(colorHex);
    this.mesh.setColorAt(i, this._color);
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  burst(x, y, z, colors, count = 18, speed = 4.5, life = 0.75, size = 1.0, grav = 8.5) {
    if (!SWITCHES.particles) return;
    for (let n = 0; n < count; n++) {
      const a = Math.random() * Math.PI * 2;
      const up = 0.4 + Math.random() * 1.1;
      const spd = (0.4 + Math.random() * 0.8) * speed;
      const c = colors[n % colors.length];
      this.spawn(
        x + (Math.random() - 0.5) * 0.3,
        y + Math.random() * 0.3,
        z + (Math.random() - 0.5) * 0.3,
        Math.cos(a) * spd,
        up * spd,
        Math.sin(a) * spd,
        c,
        life * (0.7 + Math.random() * 0.5),
        size * (0.7 + Math.random() * 0.6),
        grav
      );
    }
  }

  update(dt) {
    this.mesh.visible = SWITCHES.particles;
    if (!SWITCHES.particles) return;

    const d = this._dummy;
    for (let i = 0; i < this.maxCount; i++) {
      if (this.age[i] >= this.life[i]) continue;
      this.age[i] += dt;
      if (this.age[i] >= this.life[i]) {
        d.scale.set(0, 0, 0);
        d.updateMatrix();
        this.mesh.setMatrixAt(i, d.matrix);
        continue;
      }
      this.vy[i] -= this.grav[i] * dt;
      this.px[i] += this.vx[i] * dt;
      this.py[i] += this.vy[i] * dt;
      this.pz[i] += this.vz[i] * dt;
      if (this.py[i] < 0.06) {
        this.py[i] = 0.06;
        this.vy[i] *= -0.35;
      }
      const p = 1 - this.age[i] / this.life[i];
      const s = this.size[i] * p;
      d.position.set(this.px[i], this.py[i], this.pz[i]);
      d.rotation.set(this.age[i] * 5, this.age[i] * 4, 0);
      d.scale.set(s, s, s);
      d.updateMatrix();
      this.mesh.setMatrixAt(i, d.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
