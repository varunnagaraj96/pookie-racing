import * as THREE from 'three';
import { SWITCHES } from './switches.js';

export class ParticlePool {
  constructor(scene, maxCount = 1200, maxConfetti = 320) {
    this.maxCount = maxCount;
    this.cursor = 0;

    // 1. General crumbs / tears / sparks
    const geo = new THREE.DodecahedronGeometry(0.075, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.45,
      metalness: 0.1
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, maxCount);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;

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

    // 2. Fluttering paper-strip confetti (thin rectangular ribbons, NOT blobby hexes!)
    this.maxConfetti = maxConfetti;
    this.cCursor = 0;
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

    this._dummy = new THREE.Object3D();
    this._color = new THREE.Color();

    this._dummy.scale.set(0, 0, 0);
    this._dummy.updateMatrix();
    for (let i = 0; i < maxCount; i++) {
      this.age[i] = 999;
      this.mesh.setMatrixAt(i, this._dummy.matrix);
      this.mesh.setColorAt(i, this._color.setHex(0xffffff));
    }
    for (let i = 0; i < maxConfetti; i++) {
      this.cage[i] = 999;
      this.confettiMesh.setMatrixAt(i, this._dummy.matrix);
      this.confettiMesh.setColorAt(i, this._color.setHex(0xffffff));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.confettiMesh.instanceMatrix.needsUpdate = true;
    scene.add(this.mesh);
    scene.add(this.confettiMesh);
  }

  spawn(x, y, z, vx, vy, vz, colorHex = 0xffd166, life = 0.7, size = 1.0, grav = 9.0) {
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

  burstConfetti(x, y, z, count = 110, sideFrame = false) {
    if (!SWITCHES.particles) return;
    const palette = [0xff6b8b, 0xffd166, 0x4cc9f0, 0x52d69a, 0xc77dff, 0xffffff, 0xff9f1c];
    for (let n = 0; n < count; n++) {
      const i = this.cCursor;
      this.cCursor = (this.cCursor + 1) % this.maxConfetti;
      const a = Math.random() * Math.PI * 2;
      const spd = sideFrame ? (1.2 + Math.random() * 2.2) : (1.6 + Math.random() * 3.8);
      if (sideFrame) {
        // Keep confetti framing the left/right/upper edges and OFF Mom & Baby's faces!
        const side = (n % 2 === 0 ? -1 : 1);
        const topBias = (n % 3 === 0);
        this.cpx[i] = topBias ? x + (Math.random() - 0.5) * 3.6 : x + side * (1.25 + Math.random() * 1.65);
        this.cpy[i] = topBias ? y + 0.55 + Math.random() * 0.9 : y - 0.1 + Math.random() * 1.2;
        this.cpz[i] = z + 0.35 + (Math.random() - 0.5) * 1.6;
        this.cvx[i] = side * (0.4 + Math.random() * 1.4);
        this.cvy[i] = 1.4 + Math.random() * 2.2;
        this.cvz[i] = (Math.random() - 0.3) * 1.2;
      } else {
        this.cpx[i] = x + (Math.random() - 0.5) * 2.2;
        this.cpy[i] = y + Math.random() * 1.4;
        this.cpz[i] = z + (Math.random() - 0.5) * 1.8;
        this.cvx[i] = Math.cos(a) * spd;
        this.cvy[i] = 2.4 + Math.random() * 3.8;
        this.cvz[i] = Math.sin(a) * spd;
      }
      this.cage[i] = 0;
      this.clife[i] = 2.8 + Math.random() * 2.0;
      this.cphase[i] = Math.random() * Math.PI * 2;
      this.cspin[i] = 4.5 + Math.random() * 6.5;
      this._color.setHex(palette[n % palette.length]);
      this.confettiMesh.setColorAt(i, this._color);
    }
    if (this.confettiMesh.instanceColor) this.confettiMesh.instanceColor.needsUpdate = true;
  }

  update(dt) {
    this.mesh.visible = SWITCHES.particles;
    this.confettiMesh.visible = SWITCHES.particles;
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
      if (this.py[i] < 0.05) {
        this.py[i] = 0.05;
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

    // Update fluttering paper-strip confetti
    for (let i = 0; i < this.maxConfetti; i++) {
      if (this.cage[i] >= this.clife[i]) continue;
      this.cage[i] += dt;
      if (this.cage[i] >= this.clife[i]) {
        d.scale.set(0, 0, 0);
        d.updateMatrix();
        this.confettiMesh.setMatrixAt(i, d.matrix);
        continue;
      }
      // Air drag + gentle flutter sway
      const t = this.cage[i];
      const ph = this.cphase[i];
      this.cvx[i] *= Math.max(0, 1 - dt * 1.4);
      this.cvz[i] *= Math.max(0, 1 - dt * 1.4);
      this.cvy[i] = Math.max(-1.6, this.cvy[i] - 3.6 * dt);
      this.cpx[i] += (this.cvx[i] + Math.sin(t * 4.5 + ph) * 0.75) * dt;
      this.cpy[i] += this.cvy[i] * dt;
      this.cpz[i] += (this.cvz[i] + Math.cos(t * 3.8 + ph) * 0.55) * dt;
      if (this.cpy[i] < 0.04) {
        this.cpy[i] = 0.04;
        this.cvy[i] = 0;
        this.cvx[i] *= 0.6;
        this.cvz[i] *= 0.6;
      }
      const fade = Math.min(1, (this.clife[i] - t) * 2.0);
      d.position.set(this.cpx[i], this.cpy[i], this.cpz[i]);
      d.rotation.set(t * this.cspin[i] + ph, t * this.cspin[i] * 0.7, Math.sin(t * 5 + ph) * 1.2);
      d.scale.set(fade, fade, fade);
      d.updateMatrix();
      this.confettiMesh.setMatrixAt(i, d.matrix);
    }
    this.confettiMesh.instanceMatrix.needsUpdate = true;
  }
}
