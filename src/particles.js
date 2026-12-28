import * as THREE from 'three';
import { SWITCHES } from './switches.js';

export class ParticlePool {
  constructor(scene, maxCount = 360, maxConfetti = 150) {
    this.maxCount = maxCount;
    this.activeCount = 0;

    // 1. General crumbs / tears / sparks / dust puffs
    const geo = new THREE.OctahedronGeometry(0.075, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.45,
      metalness: 0.1
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, maxCount);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;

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
    this.col = new Uint32Array(maxCount);

    // 2. Fluttering paper-strip confetti
    this.maxConfetti = maxConfetti;
    this.activeConfetti = 0;
    const cGeo = new THREE.PlaneGeometry(0.18, 0.065);
    const cMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.35,
      metalness: 0.15,
      side: THREE.DoubleSide
    });
    this.confettiMesh = new THREE.InstancedMesh(cGeo, cMat, maxConfetti);
    this.confettiMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.confettiMesh.frustumCulled = false;
    this.confettiMesh.count = 0;

    this.cpx = new Float32Array(maxConfetti);
    this.cpy = new Float32Array(maxConfetti);
    this.cpz = new Float32Array(maxConfetti);
    this.cvx = new Float32Array(maxConfetti);
    this.cvy = new Float32Array(maxConfetti);
    this.cvz = new Float32Array(maxConfetti);
    this.cage = new Float32Array(maxConfetti);
    this.clife = new Float32Array(maxConfetti);
    this.cphase = new Float32Array(maxConfetti);
    this.cspin = new Float32Array(maxConfetti);
    this.ccol = new Uint32Array(maxConfetti);

    this._dummy = new THREE.Object3D();
    this._color = new THREE.Color();

    // Initialize instanceColor buffer once
    for (let i = 0; i < maxCount; i++) this.mesh.setColorAt(i, this._color.setHex(0xffffff));
    for (let i = 0; i < maxConfetti; i++) this.confettiMesh.setColorAt(i, this._color.setHex(0xffffff));

    scene.add(this.mesh);
    scene.add(this.confettiMesh);
  }

  spawn(x, y, z, vx, vy, vz, colorHex = 0xffd166, life = 0.7, size = 1.0, grav = 9.0) {
    if (!SWITCHES.particles) return;
    let i = this.activeCount;
    if (i >= this.maxCount) i = Math.floor(Math.random() * this.maxCount);
    else this.activeCount++;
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
    this.col[i] = colorHex;
  }

  burst(x, y, z, colors, count = 14, speed = 4.5, life = 0.65, size = 1.0, grav = 8.5) {
    if (!SWITCHES.particles) return;
    for (let n = 0; n < count; n++) {
      const a = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.75);
      const col = colors[n % colors.length];
      this.spawn(
        x, y, z,
        Math.cos(a) * spd,
        (0.5 + Math.random() * 0.9) * speed * 0.7,
        Math.sin(a) * spd,
        col,
        life * (0.7 + Math.random() * 0.5),
        size * (0.65 + Math.random() * 0.6),
        grav
      );
    }
  }

  burstConfetti(x, y, z, count = 75, sideFrame = false) {
    if (!SWITCHES.particles) return;
    const palette = [0xff6b8b, 0xffd166, 0x56b4ff, 0x5ce0a8, 0xc084fc, 0xff9e6d];
    for (let n = 0; n < count; n++) {
      let i = this.activeConfetti;
      if (i >= this.maxConfetti) i = Math.floor(Math.random() * this.maxConfetti);
      else this.activeConfetti++;
      const side = n % 2 === 0 ? 1 : -1;
      const ox = sideFrame ? side * (1.2 + Math.random() * 1.9) : (Math.random() - 0.5) * 2.2;
      const oy = sideFrame ? (Math.random() - 0.2) * 1.2 : (Math.random() - 0.3) * 0.8;
      const oz = (Math.random() - 0.5) * 1.6;
      this.cpx[i] = x + ox;
      this.cpy[i] = y + oy;
      this.cpz[i] = z + oz;
      this.cvx[i] = sideFrame ? side * (0.6 + Math.random() * 1.6) : (Math.random() - 0.5) * 4.5;
      this.cvy[i] = 1.4 + Math.random() * 2.6;
      this.cvz[i] = (Math.random() - 0.5) * 2.0;
      this.cage[i] = 0;
      this.clife[i] = 2.0 + Math.random() * 1.4;
      this.cphase[i] = Math.random() * Math.PI * 2;
      this.cspin[i] = 3.5 + Math.random() * 4.5;
      this.ccol[i] = palette[n % palette.length];
    }
  }

  update(dt) {
    const d = this._dummy;
    const c = this._color;

    // Compact-swap live particles so mesh.count === activeCount (0 active -> 0 GPU work!)
    let i = 0;
    while (i < this.activeCount) {
      this.age[i] += dt;
      if (this.age[i] >= this.life[i]) {
        const last = --this.activeCount;
        if (i < last) {
          this.px[i] = this.px[last]; this.py[i] = this.py[last]; this.pz[i] = this.pz[last];
          this.vx[i] = this.vx[last]; this.vy[i] = this.vy[last]; this.vz[i] = this.vz[last];
          this.age[i] = this.age[last]; this.life[i] = this.life[last];
          this.size[i] = this.size[last]; this.grav[i] = this.grav[last]; this.col[i] = this.col[last];
        }
        continue;
      }
      this.vy[i] -= this.grav[i] * dt;
      this.px[i] += this.vx[i] * dt;
      this.py[i] += this.vy[i] * dt;
      this.pz[i] += this.vz[i] * dt;
      if (this.py[i] < 0.04) {
        this.py[i] = 0.04;
        this.vy[i] *= -0.35;
      }
      const s = this.size[i] * Math.max(0.01, 1 - this.age[i] / this.life[i]);
      d.position.set(this.px[i], this.py[i], this.pz[i]);
      d.rotation.set(this.age[i] * 6, this.age[i] * 4, 0);
      d.scale.set(s, s, s);
      d.updateMatrix();
      this.mesh.setMatrixAt(i, d.matrix);
      this.mesh.setColorAt(i, c.setHex(this.col[i]));
      i++;
    }
    this.mesh.count = this.activeCount;
    if (this.activeCount > 0) {
      this.mesh.instanceMatrix.needsUpdate = true;
      if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    }

    // Compact-swap live confetti
    let j = 0;
    while (j < this.activeConfetti) {
      this.cage[j] += dt;
      if (this.cage[j] >= this.clife[j]) {
        const last = --this.activeConfetti;
        if (j < last) {
          this.cpx[j] = this.cpx[last]; this.cpy[j] = this.cpy[last]; this.cpz[j] = this.cpz[last];
          this.cvx[j] = this.cvx[last]; this.cvy[j] = this.cvy[last]; this.cvz[j] = this.cvz[last];
          this.cage[j] = this.cage[last]; this.clife[j] = this.clife[last];
          this.cphase[j] = this.cphase[last]; this.cspin[j] = this.cspin[last]; this.ccol[j] = this.ccol[last];
        }
        continue;
      }
      this.cvy[j] -= 2.2 * dt;
      if (this.cvy[j] < -1.2) this.cvy[j] = -1.2;
      this.cpx[j] += (this.cvx[j] + Math.sin(this.cage[j] * 4.5 + this.cphase[j]) * 0.7) * dt;
      this.cpy[j] += this.cvy[j] * dt;
      this.cpz[j] += this.cvz[j] * dt;
      const fade = 1 - Math.max(0, (this.cage[j] - this.clife[j] * 0.7) / (this.clife[j] * 0.3));
      d.position.set(this.cpx[j], Math.max(0.05, this.cpy[j]), this.cpz[j]);
      d.rotation.set(this.cage[j] * this.cspin[j], this.cphase[j] + this.cage[j] * 2.5, Math.sin(this.cage[j] * 5) * 0.8);
      d.scale.set(fade, fade, fade);
      d.updateMatrix();
      this.confettiMesh.setMatrixAt(j, d.matrix);
      this.confettiMesh.setColorAt(j, c.setHex(this.ccol[j]));
      j++;
    }
    this.confettiMesh.count = this.activeConfetti;
    if (this.activeConfetti > 0) {
      this.confettiMesh.instanceMatrix.needsUpdate = true;
      if (this.confettiMesh.instanceColor) this.confettiMesh.instanceColor.needsUpdate = true;
    }
  }

  clear() {
    this.activeCount = 0;
    this.activeConfetti = 0;
    this.mesh.count = 0;
    this.confettiMesh.count = 0;
  }
}
