import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { SWITCHES } from './switches.js';

// Composite Final Realism Shader:
// - Subtle screen-space AO crevice contrast (ao)
// - Volumetric golden sunbeam scattering glow (volumetric)
// - Velocity-scaled radial speed motion blur (motionBlur)
// - ACES Filmic tone mapping + warm nursery color grade + gentle vignette (grade)
const RealismCompositeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uEnableAO: { value: 1.0 },
    uEnableVolumetric: { value: 1.0 },
    uEnableMotionBlur: { value: 1.0 },
    uEnableGrade: { value: 1.0 },
    uSpeedFactor: { value: 0.0 },
    uSunScreenPos: { value: new THREE.Vector2(0.28, 0.78) }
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
    uniform float uEnableAO;
    uniform float uEnableVolumetric;
    uniform float uEnableMotionBlur;
    uniform float uEnableGrade;
    uniform float uSpeedFactor;
    uniform vec2 uSunScreenPos;
    varying vec2 vUv;

    vec3 acesFilm(vec3 x) {
      float a = 2.51;
      float b = 0.03;
      float c = 2.43;
      float d = 0.59;
      float e = 0.14;
      return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
    }

    float luma(vec3 c) {
      return dot(c, vec3(0.299, 0.587, 0.114));
    }

    void main() {
      vec2 uv = vUv;
      vec3 col = texture2D(tDiffuse, uv).rgb;

      // 1. Velocity-scaled radial motion blur (10 samples)
      if (uEnableMotionBlur > 0.5 && uSpeedFactor > 0.02) {
        vec2 dir = (uv - vec2(0.5, 0.46)) * uSpeedFactor * 0.038;
        vec3 acc = col;
        float w = 1.0;
        for (int i = 1; i <= 8; i++) {
          float f = float(i) / 8.0;
          acc += texture2D(tDiffuse, clamp(uv - dir * f, 0.002, 0.998)).rgb * (1.0 - f * 0.5);
          w += (1.0 - f * 0.5);
        }
        col = acc / w;
      }

      // 2. Dual-radius local crevice AO contrast approximation
      if (uEnableAO > 0.5) {
        vec2 texel = 1.0 / uResolution;
        float cL = luma(col);
        float avgNear = 0.0;
        avgNear += luma(texture2D(tDiffuse, uv + vec2(texel.x * 2.0, 0.0)).rgb);
        avgNear += luma(texture2D(tDiffuse, uv - vec2(texel.x * 2.0, 0.0)).rgb);
        avgNear += luma(texture2D(tDiffuse, uv + vec2(0.0, texel.y * 2.0)).rgb);
        avgNear += luma(texture2D(tDiffuse, uv - vec2(0.0, texel.y * 2.0)).rgb);
        avgNear *= 0.25;
        float crevice = clamp((avgNear - cL) * 1.4, 0.0, 0.22);
        col *= (1.0 - crevice);
      }

      // 3. Soft sunlit volumetric screen-space scatter
      if (uEnableVolumetric > 0.5) {
        float dSun = distance(uv, uSunScreenPos);
        float glow = exp(-dSun * 3.2) * 0.06;
        col += vec3(1.0, 0.91, 0.74) * glow;
      }

      // 4. ACES Filmic tone grade + warm sunlit lift + subtle vignette
      if (uEnableGrade > 0.5) {
        col = acesFilm(col * 0.98);
        // Gentle warm highlights & subtle saturation pop
        float g = luma(col);
        col = mix(vec3(g), col, 1.12);
        col *= vec3(1.02, 1.00, 0.97);
        float vig = 1.0 - dot((uv - 0.5) * 1.15, (uv - 0.5) * 1.15) * 0.24;
        col *= clamp(vig, 0.74, 1.0);
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `
};

export function createPostPipeline(renderer, scene, camera) {
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.26,  // strength
    0.48,  // radius
    1.08   // threshold (>0.88 triggers only HDR emissives & sunlit windows)
  );
  composer.addPass(bloomPass);

  const compositePass = new ShaderPass(RealismCompositeShader);
  composer.addPass(compositePass);

  // Adaptive resolution state (targets 55-60 fps on mid-range phones)
  let currentScale = Math.min(window.devicePixelRatio || 1, 1.75);
  let fpsAvg = 60;
  let adaptCooldown = 0;

  function resize(w, h) {
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    bloomPass.resolution.set(w, h);
    compositePass.uniforms.uResolution.value.set(w, h);
  }

  function syncSwitches() {
    bloomPass.enabled = SWITCHES.bloom;
    compositePass.uniforms.uEnableAO.value = SWITCHES.ao ? 1.0 : 0.0;
    compositePass.uniforms.uEnableVolumetric.value = SWITCHES.volumetric ? 1.0 : 0.0;
    compositePass.uniforms.uEnableMotionBlur.value = SWITCHES.motionBlur ? 1.0 : 0.0;
    compositePass.uniforms.uEnableGrade.value = SWITCHES.grade ? 1.0 : 0.0;
  }

  function render(dt, speedFactor = 0) {
    if (dt > 0.001 && dt < 0.25) {
      const instFps = 1 / dt;
      fpsAvg = fpsAvg * 0.92 + instFps * 0.08;
      adaptCooldown -= dt;
      if (adaptCooldown <= 0) {
        if (fpsAvg < 42 && currentScale > 0.8) {
          currentScale = Math.max(0.75, currentScale - 0.15);
          renderer.setPixelRatio(currentScale);
          adaptCooldown = 2.0;
        } else if (fpsAvg > 57 && currentScale < Math.min(window.devicePixelRatio || 1, 1.75)) {
          currentScale = Math.min(Math.min(window.devicePixelRatio || 1, 1.75), currentScale + 0.1);
          renderer.setPixelRatio(currentScale);
          adaptCooldown = 3.0;
        }
      }
    }

    compositePass.uniforms.uSpeedFactor.value = Math.max(0, Math.min(1, speedFactor));
    syncSwitches();
    composer.render();
    return Math.round(fpsAvg);
  }

  return { composer, resize, render, syncSwitches };
}
