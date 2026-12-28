import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SWITCHES } from './switches.js';

const CinemaGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uAOStrength: { value: 0.34 },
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

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    void main() {
      vec2 uv = vUv;
      vec2 texel = 1.0 / uResolution;
      vec3 col = texture2D(tDiffuse, uv).rgb;

      // 1. Velocity-scaled radial motion blur
      if (uMotionBlur > 0.004) {
        vec2 dir = (uv - vec2(0.5, 0.45)) * uMotionBlur * 0.030;
        vec3 acc = col;
        float w = 1.0;
        for (int i = 1; i <= 8; i++) {
          float fi = float(i) / 8.0;
          float wt = 1.0 - fi * 0.55;
          acc += texture2D(tDiffuse, clamp(uv - dir * fi, 0.002, 0.998)).rgb * wt;
          w += wt;
        }
        col = acc / w;
      }

      // 2. Soft cinematic Depth-of-Field edge blur on Menu & Mother's Hug
      if (uDoF > 0.01) {
        float dist = length((uv - vec2(0.5, 0.52)) * vec2(1.0, 1.2));
        float blurAmt = smoothstep(0.32, 0.78, dist) * uDoF * 2.4;
        if (blurAmt > 0.15) {
          vec3 bAcc = col * 0.36;
          bAcc += texture2D(tDiffuse, clamp(uv + vec2( blurAmt,  blurAmt) * texel, 0.002, 0.998)).rgb * 0.16;
          bAcc += texture2D(tDiffuse, clamp(uv + vec2(-blurAmt,  blurAmt) * texel, 0.002, 0.998)).rgb * 0.16;
          bAcc += texture2D(tDiffuse, clamp(uv + vec2( blurAmt, -blurAmt) * texel, 0.002, 0.998)).rgb * 0.16;
          bAcc += texture2D(tDiffuse, clamp(uv + vec2(-blurAmt, -blurAmt) * texel, 0.002, 0.998)).rgb * 0.16;
          col = bAcc;
        }
      }

      // 3. Dual-radius screen-space AO (fine crease + broad contact darkening)
      if (uAOStrength > 0.01) {
        float cL = luma(col);
        float n1 = (
          luma(texture2D(tDiffuse, uv + vec2( 2.2,  0.0) * texel).rgb) +
          luma(texture2D(tDiffuse, uv + vec2(-2.2,  0.0) * texel).rgb) +
          luma(texture2D(tDiffuse, uv + vec2( 0.0,  2.2) * texel).rgb) +
          luma(texture2D(tDiffuse, uv + vec2( 0.0, -2.2) * texel).rgb)
        ) * 0.25;
        float n2 = (
          luma(texture2D(tDiffuse, uv + vec2( 7.0,  5.0) * texel).rgb) +
          luma(texture2D(tDiffuse, uv + vec2(-7.0,  5.0) * texel).rgb) +
          luma(texture2D(tDiffuse, uv + vec2( 7.0, -5.0) * texel).rgb) +
          luma(texture2D(tDiffuse, uv + vec2(-7.0, -5.0) * texel).rgb)
        ) * 0.25;
        float occ = clamp((n1 - cL) * 1.4 + (n2 - cL) * 0.75, 0.0, 0.48);
        col *= (1.0 - occ * uAOStrength);
      }

      // 4. Turbo speed lines around screen edge
      if (uTurbo > 0.02) {
        vec2 p = uv - vec2(0.5, 0.48);
        float rad = length(p);
        float ang = atan(p.y, p.x);
        float streak = sin(ang * 36.0 + uTime * 22.0) * 0.5 + 0.5;
        streak = pow(streak, 6.0) * smoothstep(0.32, 0.68, rad) * uTurbo;
        col += vec3(1.0, 0.88, 0.55) * streak * 0.26;
      }

      // 5. Filmic ACES grade + Pixar warm-sunlight / cool-shadow split-tone
      if (uGradeOn > 0.5) {
        col = acesFilm(col * 0.96);

        // Warm golden highlights & subtle cool shadow depth (rich contrast, no washout!)
        float lum = luma(col);
        vec3 warmHi = vec3(1.05, 1.01, 0.94);
        vec3 coolSh = vec3(0.93, 0.96, 1.04);
        col *= mix(coolSh, warmHi, smoothstep(0.15, 0.82, lum));

        // Subtle S-curve contrast & natural saturation boost
        col = clamp((col - 0.5) * 1.09 + 0.5, 0.0, 1.0);
        float l2 = luma(col);
        col = mix(vec3(l2), col, 1.12);

        // Cinematic soft vignette
        vec2 v = (uv - 0.5) * vec2(1.18, 1.05);
        float vig = smoothstep(0.92, 0.24, dot(v, v));
        col *= mix(0.76, 1.0, vig);

        // Ultra-subtle film grain
        float grain = (hash(uv * uResolution + fract(uTime) * 137.0) - 0.5) * 0.012;
        col = clamp(col + grain, 0.0, 1.0);
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `
};

export function createPostPipeline(renderer, scene, camera) {
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const size = new THREE.Vector2();
  renderer.getSize(size);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(Math.max(1, size.x), Math.max(1, size.y)),
    0.26,
    0.45,
    1.08
  );
  composer.addPass(bloomPass);

  const gradePass = new ShaderPass(CinemaGradeShader);
  gradePass.uniforms.uResolution.value.set(Math.max(1, size.x), Math.max(1, size.y));
  composer.addPass(gradePass);

  let fpsSmooth = 60;
  let currentScale = 1.0;

  function resize(w, h) {
    const dpr = Math.min(window.devicePixelRatio || 1, SWITCHES.quality === 'ultra' ? 1.5 : 1.0);
    renderer.setPixelRatio(dpr * currentScale);
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    bloomPass.setSize(w, h);
    gradePass.uniforms.uResolution.value.set(w * dpr * currentScale, h * dpr * currentScale);
  }

  function render(dt, { speedFactor = 0, turboFactor = 0, dofFactor = 0, hugMode = false, time = 0 } = {}) {
    if (dt > 0.001) {
      const inst = Math.min(120, 1 / dt);
      fpsSmooth = fpsSmooth * 0.92 + inst * 0.08;
    }

    bloomPass.enabled = Boolean(SWITCHES.bloom);
    bloomPass.strength = SWITCHES.bloom ? (hugMode ? 0.09 : 0.20) : 0;

    gradePass.uniforms.uAOStrength.value = SWITCHES.ao ? 0.34 : 0.0;
    gradePass.uniforms.uMotionBlur.value = SWITCHES.motionBlur ? Math.min(1.0, speedFactor) : 0.0;
    gradePass.uniforms.uTurbo.value = SWITCHES.motionBlur ? turboFactor : 0.0;
    gradePass.uniforms.uDoF.value = SWITCHES.grade ? dofFactor : 0.0;
    gradePass.uniforms.uGradeOn.value = SWITCHES.grade ? 1.0 : 0.0;
    gradePass.uniforms.uTime.value = time;

    renderer.toneMapping = SWITCHES.grade ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
    renderer.toneMappingExposure = SWITCHES.grade ? (hugMode ? 0.88 : 0.94) : 1.0;

    if (SWITCHES.bloom || SWITCHES.ao || SWITCHES.motionBlur || SWITCHES.grade) {
      composer.render();
    } else {
      renderer.render(scene, camera);
    }

    return Math.round(fpsSmooth);
  }

  return { composer, bloomPass, gradePass, resize, render, getFPS: () => Math.round(fpsSmooth) };
}
