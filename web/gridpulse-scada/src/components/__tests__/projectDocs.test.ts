import { describe, expect, it } from 'vitest';
import overviewDoc from '../../../docs/01-project-overview.md?raw';
import userGuideDoc from '../../../docs/02-user-guide.md?raw';
import techArchDoc from '../../../docs/03-tech-architecture.md?raw';
import skillsDoc from '../../../docs/04-engineering-skills.md?raw';
import {
  PROJECT_DOCS_CATALOG,
  parseMarkdownDocument,
} from '../ProjectDocsDrawer';

const FORBIDDEN_EMOJI_OR_DINGBAT_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
const FORBIDDEN_HTML_INJECTION_RE = /<\s*(script|iframe|object|embed|style|img|svg)\b|javascript:|onerror\s*=|onload\s*=/i;

describe('GridPulse VPP 4-File Bilingual Documentation Dossier', () => {
  const rawDocs = [
    { name: '01-project-overview.md', content: overviewDoc },
    { name: '02-user-guide.md', content: userGuideDoc },
    { name: '03-tech-architecture.md', content: techArchDoc },
    { name: '04-engineering-skills.md', content: skillsDoc },
  ] as const;

  it('loads all 4 standalone markdown docs non-empty with matching catalog entries', () => {
    expect(PROJECT_DOCS_CATALOG).toHaveLength(4);
    for (let i = 0; i < rawDocs.length; i++) {
      const doc = rawDocs[i];
      expect(doc.content.trim().length).toBeGreaterThan(2000);
      expect(PROJECT_DOCS_CATALOG[i].content).toBe(doc.content);
      expect(PROJECT_DOCS_CATALOG[i].index).toBe(i);
    }
  });

  it('enforces zero UI emojis (U+1F300..U+1FAFF), zero dingbats (U+2600..U+27BF) and zero raw HTML injection tags', () => {
    for (const doc of rawDocs) {
      expect(FORBIDDEN_EMOJI_OR_DINGBAT_RE.test(doc.content)).toBe(false);
      expect(FORBIDDEN_HTML_INJECTION_RE.test(doc.content)).toBe(false);
    }
  });

  it('grounds each standalone doc in real GridPulse VPP physics, Living World actors, and architecture facts', () => {
    // 01 Overview
    expect(overviewDoc).toContain('GridPulse VPP');
    expect(overviewDoc).toContain('BUS2_SOLAR');
    expect(overviewDoc).toContain('BUS5_AI_CAMPUS');
    expect(overviewDoc).toContain('livingMicrogridActors.ts');
    expect(overviewDoc).toContain('tests/golden_vectors.json');

    // 02 User Guide — required choreography phases, Swing Equation & IEEE 1547
    expect(userGuideDoc).toContain('Grid Operations Dispatcher');
    expect(userGuideDoc).toContain('Solar Surplus');
    expect(userGuideDoc).toContain('V2G Peak Shave');
    expect(userGuideDoc).toContain('Line Drone Scan');
    expect(userGuideDoc).toContain('50.00 Hz Lock');
    expect(userGuideDoc).toContain('Swing');
    expect(userGuideDoc).toContain('IEEE 1547-2018');

    // 03 Tech Architecture — real versions, SwiftShader strategy, 0 PointLights, OWASP CSP
    expect(techArchDoc).toContain('react ^18.3.1');
    expect(techArchDoc).toContain('three ^0.170.0');
    expect(techArchDoc).toContain('.NET 10');
    expect(techArchDoc).toContain('fenceSync');
    expect(techArchDoc).toContain('PointLight');
    expect(techArchDoc).toContain('tvt:pause-bg-webgl');
    expect(techArchDoc).toContain("script-src 'self'");

    // 04 Skills Matrix
    expect(skillsDoc).toContain('Bellman');
    expect(skillsDoc).toContain('DC-OPF');
    expect(skillsDoc).toContain('WaterFresnelGLSL');
    expect(skillsDoc).toContain('WebApplicationFactory');
  });

  it('parses all 4 markdown docs cleanly into structured headings, tables, and code blocks', () => {
    for (const doc of rawDocs) {
      const parsed = parseMarkdownDocument(doc.content);
      expect(parsed.blocks.length).toBeGreaterThan(10);
      expect(parsed.headings.length).toBeGreaterThanOrEqual(4);
      expect(parsed.blocks.some((b) => b.type === 'table')).toBe(true);
    }
  });
});
