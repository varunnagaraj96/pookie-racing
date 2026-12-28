import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { SWITCHES } from './switches.js';

// Snow-Rally-inspired Final Post-Processing Shader:
// - Dual-radius local crevice AO (tight + wide neighborhood occlusion)
// - Volumetric window light scattering glow
// - Velocity-scaled radial motion blur + dynamic anime/arcade speed lines at Turbo
// - ACES/AgX Filmic tone mapping + Pixar warm-highlights/cool-shadows color grade + subtle film grain + vignette
// - Gentle Depth-of-Field edge blur during Menu & Mother's Hug finale
const FilmicPostShader = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uTime: { value: 0.0 },
    uEnableAO: { value: 1.0 },
    uEnableVolumetric: { value: 1.0 },
    uEnableMotionBlur: { value: 1.0 },
    uEnableFilmic: { value: 1.0 },
    uSpeedFactor: { value: 0.0 },
    uTurboFactor: { value: 0.0 },
    uDofFactor: { value: 0.0 },
    uSunScreenPos: { value: new THREE.Vector2(0.22, 0.78) }
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uTime;
    uniform float uEnableAO;
    uniform float uEnableVolumetric;
    uniform float uEnableMotionBlur;
    uniform float uEnableFilmic;
    uniform float uSpeedFactor;
    uniform float uTurboFactor;
    uniform float uDofFactor;
    uniform vec2 uSunScreenPos;
    varying vec2 vUv;

    float luma(vec3 c) {
      return dot(c, vec3(0.299, 0.587, 0.114));
    }

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    // Smooth AgX-like filmic curve preserving golden highlights without chalky clipping
    vec3 filmicCurve(vec3 x) {
      x = max(vec3(0.0), x);
      float a = 2.51;
      float b = 0.03;
      float c = 2.43;
      float d = 0.59;
      float e = 0.14;
      return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
    }

    void main() {
      vec2 uv = vUv;
      vec2 texel = 1.0 / uResolution;
      vec3 col = texture2D(tDiffuse, uv).rgb;

      // 1. Gentle Depth-of-Field edge bokeh blur on Menu & Mother's Hug finale
      if (uEnableFilmic > 0.5 && uDofFactor > 0.01) {
        float distCenter = length((uv - vec2(0.5, 0.52)) * vec2(1.0, 1.25));
        float blurAmt = smoothstep(0.30, 0.78, distCenter) * uDofFactor * 3.2;
        if (blurAmt > 0.1) {
          vec3 bAcc = col;
          bAcc += texture2D(tDiffuse, uv + vec2(blurAmt, 0.0) * texel).rgb;
          bAcc += texture2D(tDiffuse, uv - vec2(blurAmt, 0.0) * texel).rgb;
          bAcc += texture2D(tDiffuse, uv + vec2(0.0, blurAmt) * texel).rgb;
          bAcc += texture2D(tDiffuse, uv - vec2(0.0, blurAmt) * texel).rgb;
          bAcc += texture2D(tDiffuse, uv + vec2(blurAmt, blurAmt) * 0.7 * texel).rgb;
          bAcc += texture2D(tDiffuse, uv - vec2(blurAmt, blurAmt) * 0.7 * texel).rgb;
          col = bAcc / 7.0;
        }
      }

      // 2. Velocity-scaled radial motion blur + dynamic speed lines at Rocket Turbo
      if (uEnableMotionBlur > 0.5 && uSpeedFactor > 0.02) {
        vec2 fromCenter = uv - vec2(0.5, 0.45);
        vec2 dir = fromCenter * uSpeedFactor * 0.042;
        vec3 acc = col;
        float w = 1.0;
        for (int i = 1; i <= 10; i++) {
          float f = float(i) / 10.0;
          float wt = 1.0 - f * 0.52;
          acc += texture2D(tDiffuse, clamp(uv - dir * f, 0.002, 0.998)).rgb * wt;
          w += wt;
        }
        col = acc / w;

        // Crisp radial speed lines around outer edges during Turbo!
        if (uTurboFactor > 0.05) {
          float angle = atan(fromCenter.y, fromCenter.x);
          float r = length(fromCenter);
          float streak = pow(max(0.0, sin(angle * 38.0 + uTime * 14.0) * sin(angle * 17.0 - uTime * 9.0)), 6.0);
          float edgeMask = smoothstep(0.32, 0.72, r);
          col += vec3(1.0, 0.94, 0.78) * streak * edgeMask * uTurboFactor * 0.55;
        }
      }

      // 3. Dual-radius local crevice AO (tight 2px + wide 6px neighborhood contrast)
      if (uEnableAO > 0.5) {
        float cL = luma(col);
        float nearL = 0.25 * (
          luma(texture2D(tDiffuse, uv + vec2(texel.x * 2.0, 0.0)).rgb) +
          luma(texture2D(tDiffuse, uv - vec2(texel.x * 2.0, 0.0)).rgb) +
          luma(texture2D(tDiffuse, uv + vec2(0.0, texel.y * 2.0)).rgb) +
          luma(texture2D(tDiffuse, uv - vec2(0.0, texel.y * 2.0)).rgb)
        );
        float wideL = 0.25 * (
          luma(texture2D(tDiffuse, uv + vec2(texel.x * 6.0, texel.y * 6.0)).rgb) +
          luma(texture2D(tDiffuse, uv + vec2(-texel.x * 6.0, texel.y * 6.0)).rgb) +
          luma(texture2D(tDiffuse, uv + vec2(texel.x * 6.0, -texel.y * 6.0)).rgb) +
          luma(texture2D(tDiffuse, uv + vec2(-texel.x * 6.0, -texel.y * 6.0)).rgb)
        );
        float aoTight = clamp((nearL - cL) * 1.6, 0.0, 0.16);
        float aoWide = clamp((wideL - cL) * 0.9, 0.0, 0.12);
        col *= (1.0 - aoTight - aoWide);
      }

      // 4. Soft warm sunlit volumetric scatter bloom
      if (uEnableVolumetric > 0.5) {
        float dSun = distance(uv, uSunScreenPos);
        float scatter = exp(-dSun * 3.0) * 0.085;
        col += vec3(1.0, 0.92, 0.76) * scatter;
      }

      // 5. Filmic Tone Mapping + Pixar Color Grade + Subtle Grain + Vignette
      if (uEnableFilmic > 0.5) {
        col = filmicCurve(col * 1.04);
        // Subtle split-tone: rich cool shadows, warm sunlit highlights
        float l = luma(col);
        vec3 shadowTint = vec3(0.95, 0.97, 1.04);
        vec3 hiTint = vec3(1.04, 1.00, 0.95);
        col *= mix(shadowTint, hiTint, smoothstep(0.15, 0.85, l));
        // Healthy Pixar saturation lift
        col = mix(vec3(l), col, 1.14);
        // Subtle vignette
        float vig = 1.0 - dot((uv - 0.5) * 1.15, (uv - 0.5) * 1.15) * 0.28;
        col *= clamp(vig, 0.70, 1.0);
        // Fine photographic film grain
        float grain = (hash12(uv * uResolution + fract(uTime * 37.0)) - 0.5) * 0.018;
        col += grain;
      }

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `
};

export function createPostPipeline(renderer, scene, camera) {
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.34,  // strength
    0.52,  // radius
    1.04   // threshold — triggers cleanly on HDR emissive gates, coins, thrusters & windows
  );
  composer.addPass(bloomPass);

  const compositePass = new ShaderPass(FilmicPostShader);
  composer.addPass(compositePass);

  let maxDpr = Math.min(window.devicePixelRatio || 1, 2.0);
  let currentScale = maxDpr;
  let fpsAvg = 60;
  let adaptCooldown = 0;

  function applyQualityScale() {
    if (SWITCHES.quality === 'low') {
      maxDpr = 1.0;
    } else if (SWITCHES.quality === 'high') {
      maxDpr = Math.min(window.devicePixelRatio || 1, 1.5);
    } else {
      maxDpr = Math.min(window.devicePixelRatio || 1, 2.0);
    }
    currentScale = Math.min(currentScale, maxDpr);
    renderer.setPixelRatio(currentScale);
  }

  function resize(w, h) {
    applyQualityScale();
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    bloomPass.resolution.set(w, h);
    compositePass.uniforms.uResolution.value.set(w, h);
  }

  function syncSwitches() {
    applyQualityScale();
    bloomPass.enabled = SWITCHES.bloom && SWITCHES.quality !== 'low';
    compositePass.uniforms.uEnableAO.value = SWITCHES.shadows ? 1.0 : 0.0;
    compositePass.uniforms.uEnableVolumetric.value = SWITCHES.volumetric ? 1.0 : 0.0;
    compositePass.uniforms.uEnableMotionBlur.value = SWITCHES.motionBlur ? 1.0 : 0.0;
    compositePass.uniforms.uEnableFilmic.value = SWITCHES.filmic ? 1.0 : 0.0;
  }

  function render(dt, { speedFactor = 0, turboFactor = 0, dofFactor = 0, time = 0 } = {}) {
    if (dt > 0.001 && dt < 0.25) {
      const instFps = 1 / dt;
      fpsAvg = fpsAvg * 0.92 + instFps * 0.08;
      adaptCooldown -= dt;
      if (adaptCooldown <= 0) {
        if (fpsAvg < 44 && currentScale > 0.8) {
          currentScale = Math.max(0.75, currentScale - 0.15);
          renderer.setPixelRatio(currentScale);
          adaptCooldown = 2.0;
        } else if (fpsAvg > 57 && currentScale < maxDpr) {
          currentScale = Math.min(maxDpr, currentScale + 0.1);
          renderer.setPixelRatio(currentScale);
          adaptCooldown = 3.0;
        }
      }
    }

    compositePass.uniforms.uTime.value = time;
    compositePass.uniforms.uSpeedFactor.value = Math.max(0, Math.min(1, speedFactor));
    compositePass.uniforms.uTurboFactor.value = Math.max(0, Math.min(1, turboFactor));
    compositePass.uniforms.uDofFactor.value = Math.max(0, Math.min(1, dofFactor));
    syncSwitches();
    composer.render();
    return Math.round(fpsAvg);
  }

  return { composer, resize, render, syncSwitches };
}
