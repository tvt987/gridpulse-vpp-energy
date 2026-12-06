import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { deriveRule14Fps } from '../graphics/studioStageRuntime';

describe('Wave 9 & Wave 11 Field-Hardening Regression Guards', () => {
  it('enforces StudioStageRuntime lifecycle, preserveDrawingBuffer:false, fenceSync & shadow caching', () => {
    const rt = readFileSync(resolve(process.cwd(), 'src/graphics/studioStageRuntime.ts'), 'utf-8');
    expect(rt).toContain("document.addEventListener('visibilitychange'");
    expect(rt).toContain('document.hidden');
    expect(rt).toContain('new IntersectionObserver');
    expect(rt).toContain('threshold: 0.05');
    expect(rt).toContain('preserveDrawingBuffer: false');
    expect(rt).toContain('fenceSync');
    expect(rt).toContain('clientWaitSync');
    expect(rt).toContain('scrollingUntilMs');
    expect(rt).toContain('fenceIssuedAtMs');
    expect(rt).toContain('shadowMap.autoUpdate = false');
    expect(rt).not.toContain('Math.min(cpuRenderMs, 42');
    expect(rt).toContain('setSize(width, height, false)');
    expect(rt).toContain('Math.min(60');
    expect(rt).toContain('scene.traverse(');
    expect(rt).toContain('renderer.dispose()');

    // Rule 14 unified intra-pill FPS/ms mathematical invariant
    for (const ms of [0.4, 2.8, 8.5, 16.67, 28.0, 64.0, 323.2, 950.0]) {
      const fps = deriveRule14Fps(ms);
      expect(fps).toBeGreaterThanOrEqual(1);
      expect(fps).toBeLessThanOrEqual(Math.min(60, Math.ceil(1000 / Math.max(0.1, ms)) + 2));
    }
  });

  it('enforces zero CSS blur filters over canvas, Rule 12 anti-scroll-trap & reduced-motion query', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/styles/scada.css'), 'utf-8');
    expect(css).not.toMatch(/backdrop-filter\s*:/i);
    expect(css).not.toContain('backdrop-blur');
    expect(css).not.toMatch(/overflow-x\s*:\s*hidden/i);
    expect(css).not.toMatch(/scroll-behavior\s*:\s*smooth/i);
    expect(css).toContain('overflow-x: clip');
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).toContain('content-visibility: auto');
    expect(css).toContain('cubic-bezier(0.22, 1, 0.36, 1)');
  });

  it('enforces Rule 5 Vite chunking (base ./, Windows backslash normalization, workbench-deep)', () => {
    const vite = readFileSync(resolve(process.cwd(), 'vite.config.ts'), 'utf-8');
    expect(vite).toContain("base: './'");
    expect(vite).toContain("split('\\\\').join('/')");
    expect(vite).toContain("'graphics-aaa'");
    expect(vite).toContain("'workbench-deep'");
  });

  it('enforces strict OWASP CSP with zero unsafe-eval and zero external CDN URLs in index.html', () => {
    const html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf-8');
    expect(html).toContain('Content-Security-Policy');
    expect(html).not.toContain('unsafe-eval');
    expect(html).not.toContain('unpkg.com');
    expect(html).not.toContain('cdn.jsdelivr.net');
    expect(html).not.toContain('fonts.googleapis.com');
  });

  it('implements VIP Pro Studio keyboard shortcuts while guarding editable inputs', () => {
    const appSrc = readFileSync(resolve(process.cwd(), 'src/App.tsx'), 'utf-8');
    expect(appSrc).toContain("window.addEventListener('keydown'");
    expect(appSrc).toContain("target.tagName === 'INPUT'");
    expect(appSrc).toContain("target.tagName === 'TEXTAREA'");
    expect(appSrc).toContain("target.tagName === 'SELECT'");
    expect(appSrc).toContain('target.isContentEditable');
    expect(appSrc).toContain("e.code === 'Space'");
    expect(appSrc).toContain("e.key === '?'");
    expect(appSrc).toContain('shortcut-legend-pill');
  });

  it('uses zero PointLights, updates HUD via refs (Rules 9-10) & enforces Rule 12 bare-wheel scrolling', () => {
    const sceneSrc = readFileSync(resolve(process.cwd(), 'src/components/MicrogridScene3D.tsx'), 'utf-8');
    const builderSrc = readFileSync(resolve(process.cwd(), 'src/scene/buildMicrogridCampus.ts'), 'utf-8');
    expect(sceneSrc).not.toContain('new THREE.PointLight');
    expect(builderSrc).not.toContain('new THREE.PointLight');
    expect(sceneSrc).toContain('fps-telemetry-pill');
    expect(sceneSrc).toContain('fpsTextRef.current.textContent');
    expect(sceneSrc).toContain('e.ctrlKey || e.metaKey || e.altKey');
  });
});
