import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SWITCHES, IS_MOBILE } from './switches.js';

const CinemaGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uAOStrength: { value: 0.24 },
    uMotionBlur: { value: 0.0 },
    uTurbo: { value: 0.0 },
    uDoF: { value: 0.0 },
    uGradeOn: { value: 1.0 },
    uTime: { value: 0.0 }
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uAOStrength;
    uniform float uMotionBlur;
    uniform float uTurbo;
    uniform float uDoF;
    uniform float uGradeOn;
    uniform float uTime;
    varying vec2 vUv;

    vec3 acesFilm(vec3 x) {
      const float a = 2.51;
      const float b = 0.03;
      const float c = 2.43;
      const float d = 0.59;
      const float e = 0.14;
      return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
    }

    float luma(vec3 c) {
      return dot(c, vec3(0.299, 0.587, 0.114));
    }

    void main() {
      vec2 uv = vUv;
      vec2 texel = 1.0 / uResolution;
      vec3 col = texture2D(tDiffuse, uv).rgb;

      if (uMotionBlur > 0.008) {
        vec2 dir = (uv - vec2(0.5, 0.45)) * uMotionBlur * 0.022;
        vec3 acc = col;
        float w = 1.0;
        for (int i = 1; i <= 4; i++) {
          float fi = float(i) / 4.0;
          float wt = 1.0 - fi * 0.5;
          acc += texture2D(tDiffuse, clamp(uv - dir * fi, 0.002, 0.998)).rgb * wt;
          w += wt;
        }
        col = acc / w;
      }

      if (uTurbo > 0.02) {
        vec2 p = uv - vec2(0.5, 0.48);
        float rad = length(p);
        float ang = atan(p.y, p.x);
        float streak = sin(ang * 36.0 + uTime * 22.0) * 0.5 + 0.5;
        streak = pow(streak, 6.0) * smoothstep(0.32, 0.68, rad) * uTurbo;
        col += vec3(1.0, 0.88, 0.55) * streak * 0.24;
      }

      if (uGradeOn > 0.5) {
        col = acesFilm(col * 0.98);
        float lum = luma(col);
        col *= mix(vec3(0.95, 0.97, 1.03), vec3(1.04, 1.01, 0.95), smoothstep(0.15, 0.82, lum));
        col = clamp((col - 0.5) * 1.07 + 0.5, 0.0, 1.0);
        float l2 = luma(col);
        col = mix(vec3(l2), col, 1.10);
        vec2 v = (uv - 0.5) * vec2(1.15, 1.04);
        float vig = smoothstep(0.94, 0.24, dot(v, v));
        col *= mix(0.82, 1.0, vig);
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `
};

export function createPostPipeline(renderer, scene, camera) {
  let composer = null;
  let bloomPass = null;
  let gradePass = null;

  let fpsSmooth = 60;
  let lastW = 1280;
  let lastH = 720;
  let dynamicScale = 1.0;
  let lastScaleCheck = 0;

  function ensureComposer() {
    if (composer) return;
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, lastW), Math.max(1, lastH)),
      0.22,
      0.42,
      1.10
    );
    composer.addPass(bloomPass);
    gradePass = new ShaderPass(CinemaGradeShader);
    gradePass.uniforms.uResolution.value.set(Math.max(1, lastW), Math.max(1, lastH));
    composer.addPass(gradePass);
  }

  function applyResolution(w, h) {
    lastW = w;
    lastH = h;
    const maxDpr = SWITCHES.quality === 'ultra' ? (IS_MOBILE ? 1.5 : 2.0) : (IS_MOBILE ? 1.35 : 1.5);
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr) * dynamicScale;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    if (composer) {
      composer.setSize(w, h);
      bloomPass.setSize(w, h);
      gradePass.uniforms.uResolution.value.set(Math.max(1, w * dpr), Math.max(1, h * dpr));
    }
  }

  function resize(w, h) {
    applyResolution(w, h);
  }

  function render(dt, { speedFactor = 0, turboFactor = 0, dofFactor = 0, hugMode = false, time = 0 } = {}) {
    if (dt > 0.001) {
      const inst = Math.min(120, 1 / dt);
      fpsSmooth = fpsSmooth * 0.92 + inst * 0.08;
    }

    // Gentle dynamic resolution scaling (checked at most once every 2.5s, never per-frame!)
    if (time - lastScaleCheck > 2.5 && time > 2.0) {
      lastScaleCheck = time;
      let targetScale = dynamicScale;
      if (fpsSmooth < 36 && dynamicScale > 0.78) targetScale = 0.78;
      else if (fpsSmooth > 54 && dynamicScale < 1.0) targetScale = 1.0;
      if (targetScale !== dynamicScale) {
        dynamicScale = targetScale;
        applyResolution(lastW, lastH);
      }
    }

    const useComposer = SWITCHES.quality === 'ultra' && !IS_MOBILE &&
      (SWITCHES.bloom || SWITCHES.motionBlur || SWITCHES.grade);

    renderer.toneMapping = SWITCHES.grade ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;

    if (useComposer) {
      ensureComposer();
      renderer.toneMappingExposure = SWITCHES.grade ? (hugMode ? 0.92 : 0.98) : 1.0;
      bloomPass.enabled = Boolean(SWITCHES.bloom);
      bloomPass.strength = SWITCHES.bloom ? (hugMode ? 0.09 : 0.18) : 0;
      gradePass.uniforms.uAOStrength.value = SWITCHES.ao ? 0.24 : 0.0;
      gradePass.uniforms.uMotionBlur.value = SWITCHES.motionBlur ? Math.min(1.0, speedFactor) : 0.0;
      gradePass.uniforms.uTurbo.value = SWITCHES.motionBlur ? turboFactor : 0.0;
      gradePass.uniforms.uDoF.value = SWITCHES.grade ? dofFactor : 0.0;
      gradePass.uniforms.uGradeOn.value = SWITCHES.grade ? 1.0 : 0.0;
      gradePass.uniforms.uTime.value = time;
      composer.render();
    } else {
      // Smooth Mode: Direct native WebGLRenderer with ACESFilmicToneMapping — ZERO extra passes!
      renderer.toneMappingExposure = SWITCHES.grade ? (hugMode ? 0.98 : 1.06) : 1.0;
      renderer.render(scene, camera);
    }

    return Math.round(fpsSmooth);
  }

  return { resize, render, getFPS: () => Math.round(fpsSmooth) };
}
