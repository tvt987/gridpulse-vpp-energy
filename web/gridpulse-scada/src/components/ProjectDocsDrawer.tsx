import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Locale } from '../i18n/translations';
import overviewDoc from '../../docs/01-project-overview.md?raw';
import userGuideDoc from '../../docs/02-user-guide.md?raw';
import techArchDoc from '../../docs/03-tech-architecture.md?raw';
import skillsDoc from '../../docs/04-engineering-skills.md?raw';

export interface ProjectDocEntry {
  readonly id: string;
  readonly index: number;
  readonly code: string;
  readonly filename: string;
  readonly tabLabelVi: string;
  readonly tabLabelEn: string;
  readonly titleVi: string;
  readonly titleEn: string;
  readonly content: string;
}

export const PROJECT_DOCS_CATALOG: readonly ProjectDocEntry[] = [
  {
    id: 'overview',
    index: 0,
    code: '01',
    filename: 'docs/01-project-overview.md',
    tabLabelVi: '01 Tổng Quan',
    tabLabelEn: '01 Overview',
    titleVi: 'Tổng Quan Dự Án & Thế Giới Sống 3D',
    titleEn: 'Project Overview & Living World 3D',
    content: overviewDoc,
  },
  {
    id: 'user-guide',
    index: 1,
    code: '02',
    filename: 'docs/02-user-guide.md',
    tabLabelVi: '02 Hướng Dẫn',
    tabLabelEn: '02 User Guide',
    titleVi: 'Hướng Dẫn Vận Hành SCADA & 4 Pha Điều Độ',
    titleEn: 'SCADA Operations & 4-Phase Choreography Guide',
    content: userGuideDoc,
  },
  {
    id: 'tech-architecture',
    index: 2,
    code: '03',
    filename: 'docs/03-tech-architecture.md',
    tabLabelVi: '03 Công Nghệ',
    tabLabelEn: '03 Architecture',
    titleVi: 'Công Nghệ Bên Trong, Shader GLSL & 60 FPS',
    titleEn: 'Tech Stack, GLSL Shaders & 60 FPS Runtime',
    content: techArchDoc,
  },
  {
    id: 'engineering-skills',
    index: 3,
    code: '04',
    filename: 'docs/04-engineering-skills.md',
    tabLabelVi: '04 Kỹ Năng',
    tabLabelEn: '04 Skills Matrix',
    titleVi: 'Ma Trận Kỹ Năng Kỹ Thuật Solution Architect',
    titleEn: 'Solution Architect Engineering Skills Matrix',
    content: skillsDoc,
  },
] as const;

export interface MarkdownHeading {
  readonly id: string;
  readonly level: number;
  readonly text: string;
}

type MarkdownBlock =
  | { readonly type: 'heading'; readonly level: number; readonly text: string; readonly id: string }
  | { readonly type: 'paragraph'; readonly text: string }
  | { readonly type: 'blockquote'; readonly lines: readonly string[] }
  | { readonly type: 'hr' }
  | { readonly type: 'code'; readonly lang: string; readonly code: string }
  | {
      readonly type: 'list';
      readonly ordered: boolean;
      readonly items: readonly { readonly text: string; readonly subItems: readonly string[] }[];
    }
  | {
      readonly type: 'table';
      readonly headers: readonly string[];
      readonly rows: readonly (readonly string[])[];
    };

function slugifyHeading(raw: string, fallbackIndex: number): string {
  const normalized = raw
    .toLowerCase()
    .replace(/[`*_~]/g, '')
    .replace(/[^a-z0-9\u00c0-\u024f\u1e00-\u1eff]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalized ? `doc-sec-${normalized}-${fallbackIndex}` : `doc-sec-${fallbackIndex}`;
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return false;
  const cells = splitTableRow(trimmed);
  return cells.length > 0 && cells.every((c) => /^:?-{3,}:?$/.test(c));
}

export function parseMarkdownDocument(raw: string): {
  readonly blocks: readonly MarkdownBlock[];
  readonly headings: readonly MarkdownHeading[];
} {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];
  const headings: MarkdownHeading[] = [];
  let idx = 0;
  let headingCounter = 0;

  while (idx < lines.length) {
    const line = lines[idx];
    const trimmed = line.trim();

    if (!trimmed) {
      idx += 1;
      continue;
    }

    // Fenced code block
    const fenceMatch = /^```([a-zA-Z0-9_-]*)\s*$/.exec(trimmed);
    if (fenceMatch) {
      const lang = fenceMatch[1] || 'text';
      const codeLines: string[] = [];
      idx += 1;
      while (idx < lines.length && !/^```\s*$/.test(lines[idx].trim())) {
        codeLines.push(lines[idx]);
        idx += 1;
      }
      if (idx < lines.length) idx += 1;
      blocks.push({ type: 'code', lang, code: codeLines.join('\n') });
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
      idx += 1;
      continue;
    }

    // Heading (# .. ####)
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2].trim();
      const id = slugifyHeading(text, headingCounter++);
      blocks.push({ type: 'heading', level, text, id });
      if (level === 2 || level === 3) {
        headings.push({ id, level, text: text.replace(/[`*_~]/g, '') });
      }
      idx += 1;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (idx < lines.length && lines[idx].trim().startsWith('>')) {
        quoteLines.push(lines[idx].trim().replace(/^>\s?/, ''));
        idx += 1;
      }
      blocks.push({ type: 'blockquote', lines: quoteLines });
      continue;
    }

    // GFM Table
    if (trimmed.includes('|') && idx + 1 < lines.length && isTableSeparator(lines[idx + 1])) {
      const headers = splitTableRow(trimmed);
      idx += 2;
      const rows: string[][] = [];
      while (idx < lines.length) {
        const rowLine = lines[idx].trim();
        if (!rowLine || !rowLine.includes('|')) break;
        rows.push(splitTableRow(rowLine));
        idx += 1;
      }
      blocks.push({ type: 'table', headers, rows });
      continue;
    }

    // Unordered or Ordered List (with 2-space indented sub-bullets)
    const ulMatch = /^[-*]\s+(.+)$/.exec(trimmed);
    const olMatch = /^\d+\.\s+(.+)$/.exec(trimmed);
    if (ulMatch || olMatch) {
      const ordered = Boolean(olMatch);
      const items: { text: string; subItems: string[] }[] = [];
      while (idx < lines.length) {
        const curRaw = lines[idx];
        const curTrim = curRaw.trim();
        if (!curTrim) break;
        const subBullet = /^\s{2,}[-*]\s+(.+)$/.exec(curRaw);
        if (subBullet && items.length > 0) {
          items[items.length - 1].subItems.push(subBullet[1].trim());
          idx += 1;
          continue;
        }
        const topMatch = ordered
          ? /^\d+\.\s+(.+)$/.exec(curTrim)
          : /^[-*]\s+(.+)$/.exec(curTrim);
        if (!topMatch) break;
        items.push({ text: topMatch[1].trim(), subItems: [] });
        idx += 1;
      }
      blocks.push({ type: 'list', ordered, items });
      continue;
    }

    // Paragraph (join contiguous plain lines)
    const paraLines: string[] = [trimmed];
    idx += 1;
    while (idx < lines.length) {
      const nextTrim = lines[idx].trim();
      if (
        !nextTrim ||
        /^```/.test(nextTrim) ||
        /^#{1,4}\s+/.test(nextTrim) ||
        nextTrim.startsWith('>') ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(nextTrim) ||
        /^[-*]\s+/.test(nextTrim) ||
        /^\d+\.\s+/.test(nextTrim) ||
        (nextTrim.includes('|') && idx + 1 < lines.length && isTableSeparator(lines[idx + 1]))
      ) {
        break;
      }
      paraLines.push(nextTrim);
      idx += 1;
    }
    blocks.push({ type: 'paragraph', text: paraLines.join(' ') });
  }

  return { blocks, headings };
}

function renderInlineMarkdown(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenRegex = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let partIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    const key = `${keyPrefix}-${partIdx++}`;

    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code key={key} className="docs-inline-code">
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={key} className="docs-strong">
          {renderInlineMarkdown(token.slice(2, -2), `${key}-b`)}
        </strong>,
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={key} className="docs-em">
          {token.slice(1, -1)}
        </em>,
      );
    } else if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (linkMatch) {
        const label = linkMatch[1];
        const href = linkMatch[2].trim();
        if (/^https?:\/\//i.test(href)) {
          nodes.push(
            <a
              key={key}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="docs-link"
            >
              {label}
            </a>,
          );
        } else {
          nodes.push(<span key={key}>{label}</span>);
        }
      } else {
        nodes.push(token);
      }
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

export interface ProjectDocsDrawerProps {
  readonly locale: Locale;
}

export const ProjectDocsDrawer: React.FC<ProjectDocsDrawerProps> = ({ locale }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTabIndex, setActiveTabIndex] = useState(0);
  const [copiedState, setCopiedState] = useState<'idle' | 'copied'>('idle');
  const articleRef = useRef<HTMLDivElement | null>(null);
  const hasOpenedRef = useRef(false);

  const activeDoc = PROJECT_DOCS_CATALOG[activeTabIndex] ?? PROJECT_DOCS_CATALOG[0];

  const parsedDoc = useMemo(() => parseMarkdownDocument(activeDoc.content), [activeDoc.content]);

  // Pause background WebGL2 runtime cleanly while reading docs (0% GPU burn)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (isOpen) {
      hasOpenedRef.current = true;
      window.dispatchEvent(new CustomEvent('tvt:pause-bg-webgl', { detail: { paused: true } }));
    } else if (hasOpenedRef.current) {
      window.dispatchEvent(new CustomEvent('tvt:pause-bg-webgl', { detail: { paused: false } }));
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (hasOpenedRef.current && typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('tvt:pause-bg-webgl', { detail: { paused: false } }));
      }
    };
  }, []);

  // Escape key closes drawer cleanly
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen]);

  // Reset article scroll to top whenever switching docs tab
  useEffect(() => {
    if (articleRef.current) {
      articleRef.current.scrollTop = 0;
    }
    setCopiedState('idle');
  }, [activeTabIndex, isOpen]);

  const handleCopyMarkdown = useCallback(async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(activeDoc.content);
        setCopiedState('copied');
        window.setTimeout(() => setCopiedState('idle'), 1800);
      }
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  }, [activeDoc.content]);

  const handleJumpToSection = useCallback((headingId: string) => {
    const el = document.getElementById(headingId);
    if (el) {
      el.scrollIntoView({ behavior: 'auto', block: 'start' });
    }
  }, []);

  return (
    <>
      <button
        type="button"
        data-testid="project-docs-launcher"
        className={`docs-launcher-btn ${isOpen ? 'active' : ''}`}
        onClick={() => setIsOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        title={locale === 'VI' ? 'Mở Hồ Sơ Tài Liệu Kỹ Thuật Dự Án' : 'Open Project Engineering Documentation'}
      >
        <svg
          className="docs-launcher-icon"
          viewBox="0 0 16 16"
          width="12"
          height="12"
          aria-hidden="true"
        >
          <path
            d="M3 2.5h7.5L13 5v8.5H3V2.5zm7 0V5.5h3M5.2 7.5h5.6M5.2 10h5.6M5.2 12.2h3.4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.35"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span>{locale === 'VI' ? 'Tài Liệu' : 'Docs & Tech'}</span>
      </button>

      {isOpen && (
        <div
          className="docs-modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setIsOpen(false);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={locale === 'VI' ? 'Hồ Sơ Tài Liệu Kỹ Thuật GridPulse VPP' : 'GridPulse VPP Engineering Documentation'}
            data-testid="project-docs-drawer"
            className="docs-modal-shell"
          >
            {/* Top Header */}
            <header className="docs-modal-header">
              <div className="docs-modal-brand">
                <span className="docs-brand-chip">GP50 DOCS</span>
                <div className="docs-brand-meta">
                  <div className="docs-modal-title">
                    {locale === 'VI'
                      ? 'Hồ Sơ Kỹ Thuật GridPulse VPP'
                      : 'GridPulse VPP // Engineering Dossier'}
                  </div>
                  <div className="docs-modal-sub">
                    <span className="docs-file-pill">{activeDoc.filename}</span>
                    <span className="docs-webgl-pill">
                      {locale === 'VI' ? 'WEBGL TẠM DỪNG (0% GPU)' : 'WEBGL PAUSED (0% GPU)'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="docs-header-actions">
                <button
                  type="button"
                  className={`docs-action-btn ${copiedState === 'copied' ? 'copied' : ''}`}
                  onClick={handleCopyMarkdown}
                >
                  {copiedState === 'copied'
                    ? locale === 'VI'
                      ? 'Đã Sao Chép MD'
                      : 'Copied MD'
                    : locale === 'VI'
                      ? 'Sao Chép Markdown'
                      : 'Copy Markdown'}
                </button>
                <button
                  type="button"
                  data-testid="project-docs-close"
                  className="docs-close-btn"
                  onClick={() => setIsOpen(false)}
                  aria-label={locale === 'VI' ? 'Đóng tài liệu' : 'Close documentation'}
                >
                  ESC
                </button>
              </div>
            </header>

            {/* 4 Standalone Document Tabs */}
            <nav className="docs-tab-bar" role="tablist" aria-label="Documentation chapters">
              {PROJECT_DOCS_CATALOG.map((doc) => {
                const isActive = doc.index === activeTabIndex;
                return (
                  <button
                    key={doc.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    data-testid={`project-docs-tab-${doc.index}`}
                    className={`docs-tab-btn ${isActive ? 'active' : ''}`}
                    onClick={() => setActiveTabIndex(doc.index)}
                  >
                    <span className="docs-tab-label">
                      {locale === 'VI' ? doc.tabLabelVi : doc.tabLabelEn}
                    </span>
                  </button>
                );
              })}
            </nav>

            {/* Body: Section Jump Sidebar + Pure JSX Markdown Article */}
            <div className="docs-body-grid">
              <aside className="docs-toc-sidebar" aria-label="Quick section jump">
                <div className="docs-toc-head">
                  {locale === 'VI' ? 'MỤC LỤC NHANH' : 'SECTION JUMP'}
                </div>
                <div className="docs-toc-list">
                  {parsedDoc.headings.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      className={`docs-toc-item ${h.level === 3 ? 'sub' : ''}`}
                      onClick={() => handleJumpToSection(h.id)}
                    >
                      {h.text}
                    </button>
                  ))}
                </div>
              </aside>

              <article
                ref={articleRef}
                className="docs-article-pane"
                aria-label={locale === 'VI' ? activeDoc.titleVi : activeDoc.titleEn}
              >
                {parsedDoc.blocks.map((block, bIdx) => {
                  const key = `${activeDoc.id}-b-${bIdx}`;
                  switch (block.type) {
                    case 'heading': {
                      if (block.level === 1) {
                        return (
                          <h1 key={key} id={block.id} className="docs-h1">
                            {renderInlineMarkdown(block.text, key)}
                          </h1>
                        );
                      }
                      if (block.level === 2) {
                        return (
                          <h2 key={key} id={block.id} className="docs-h2">
                            {renderInlineMarkdown(block.text, key)}
                          </h2>
                        );
                      }
                      if (block.level === 3) {
                        return (
                          <h3 key={key} id={block.id} className="docs-h3">
                            {renderInlineMarkdown(block.text, key)}
                          </h3>
                        );
                      }
                      return (
                        <h4 key={key} id={block.id} className="docs-h4">
                          {renderInlineMarkdown(block.text, key)}
                        </h4>
                      );
                    }
                    case 'paragraph':
                      return (
                        <p key={key} className="docs-p">
                          {renderInlineMarkdown(block.text, key)}
                        </p>
                      );
                    case 'blockquote':
                      return (
                        <blockquote key={key} className="docs-blockquote">
                          {block.lines.map((line, lIdx) => (
                            <p key={`${key}-q-${lIdx}`}>
                              {renderInlineMarkdown(line, `${key}-q-${lIdx}`)}
                            </p>
                          ))}
                        </blockquote>
                      );
                    case 'hr':
                      return <hr key={key} className="docs-hr" />;
                    case 'code':
                      return (
                        <div key={key} className="docs-code-block">
                          <div className="docs-code-head">{block.lang.toUpperCase()}</div>
                          <pre className="docs-pre">
                            <code>{block.code}</code>
                          </pre>
                        </div>
                      );
                    case 'list': {
                      const ListTag = block.ordered ? 'ol' : 'ul';
                      return (
                        <ListTag key={key} className={`docs-list ${block.ordered ? 'ordered' : 'unordered'}`}>
                          {block.items.map((item, iIdx) => (
                            <li key={`${key}-li-${iIdx}`} className="docs-li">
                              <span>{renderInlineMarkdown(item.text, `${key}-li-${iIdx}`)}</span>
                              {item.subItems.length > 0 && (
                                <ul className="docs-sublist">
                                  {item.subItems.map((sub, sIdx) => (
                                    <li key={`${key}-sub-${iIdx}-${sIdx}`}>
                                      {renderInlineMarkdown(sub, `${key}-sub-${iIdx}-${sIdx}`)}
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </li>
                          ))}
                        </ListTag>
                      );
                    }
                    case 'table':
                      return (
                        <div key={key} className="docs-table-wrap">
                          <table className="docs-table">
                            <thead>
                              <tr>
                                {block.headers.map((head, hIdx) => (
                                  <th key={`${key}-th-${hIdx}`}>
                                    {renderInlineMarkdown(head, `${key}-th-${hIdx}`)}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {block.rows.map((row, rIdx) => (
                                <tr key={`${key}-tr-${rIdx}`}>
                                  {row.map((cell, cIdx) => (
                                    <td key={`${key}-td-${rIdx}-${cIdx}`}>
                                      {renderInlineMarkdown(cell, `${key}-td-${rIdx}-${cIdx}`)}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      );
                  }
                })}
              </article>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
