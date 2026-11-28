'use client';

import { useState, type ComponentPropsWithoutRef } from 'react';

/**
 * Image renderer for markdown that comes from a model or other third-party
 * text (chat replies, shared chats, model descriptions).
 *
 * Markdown such as `![](https://example.com/pixel?q=...)` would otherwise make
 * the browser fetch that URL as soon as the message renders, without the user
 * doing anything. Whoever controls the text decides the URL, so it can carry
 * conversation content to a third-party server.
 *
 * Remote images are therefore never loaded automatically. Only images that
 * cause no third-party request render inline:
 *   - `data:image/...` URIs (the bytes are already in the message),
 *   - `blob:` URLs (created locally by this page),
 *   - same-origin paths such as `/logo.svg`.
 * Every other image shows a placeholder naming the host; it loads only after
 * the user clicks, and then with `referrerPolicy="no-referrer"`.
 */

type MarkdownImageProps = ComponentPropsWithoutRef<'img'> & { node?: unknown };

export type MarkdownImageSource =
  | { kind: 'inline'; src: string }
  | { kind: 'remote'; src: string; host: string }
  | { kind: 'blocked' };

export function classifyMarkdownImageSrc(src: unknown): MarkdownImageSource {
  if (typeof src !== 'string') return { kind: 'blocked' };
  const value = src.trim();
  if (!value) return { kind: 'blocked' };

  if (/^data:image\//i.test(value) || /^blob:/i.test(value)) {
    return { kind: 'inline', src: value };
  }

  // Same-origin path: a single leading slash, not protocol-relative ("//host")
  // and not a backslash variant ("/\host") that some browsers normalise.
  if (/^\/(?![/\\])/.test(value)) {
    return { kind: 'inline', src: value };
  }

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    // Relative paths like "img.png" or garbage: nothing safe to load.
    return { kind: 'blocked' };
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    return { kind: 'blocked' };
  }
  return { kind: 'remote', src: url.toString(), host: url.host };
}

export function SafeMarkdownImage({ node: _node, src, alt, title, className }: MarkdownImageProps) {
  const [loadRemote, setLoadRemote] = useState(false);
  const source = classifyMarkdownImageSrc(src);
  const label = typeof alt === 'string' && alt.trim() ? alt.trim() : 'image';

  if (source.kind === 'inline' || (source.kind === 'remote' && loadRemote)) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={source.src}
        alt={alt ?? ''}
        title={title}
        className={className}
        loading="lazy"
        referrerPolicy="no-referrer"
        style={{ maxWidth: '100%' }}
      />
    );
  }

  if (source.kind === 'blocked') {
    return (
      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground" data-testid="markdown-image-blocked">
        [{label}]
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setLoadRemote(true)}
      className="not-prose inline-flex items-center gap-1.5 rounded-md border border-border bg-muted/40 px-2 py-1 text-xs text-muted-foreground hover:bg-muted"
      title={`Load image from ${source.host}`}
      data-testid="markdown-image-placeholder"
    >
      <span>
        {label} <span className="opacity-70">({source.host}, click to load)</span>
      </span>
    </button>
  );
}

/** Spread into a react-markdown `components` map. */
export const safeMarkdownImageComponents = { img: SafeMarkdownImage } as const;
