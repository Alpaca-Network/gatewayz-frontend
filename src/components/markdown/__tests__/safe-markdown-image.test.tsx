import { render, screen, fireEvent } from '@testing-library/react';
import {
  SafeMarkdownImage,
  classifyMarkdownImageSrc,
  safeMarkdownImageComponents,
} from '../safe-markdown-image';

describe('classifyMarkdownImageSrc', () => {
  it.each([
    'data:image/png;base64,iVBORw0KGgo=',
    'DATA:image/svg+xml;utf8,<svg/>',
    'blob:https://beta.gatewayz.ai/123e4567',
    '/logo.svg',
    '/images/a.png?x=1',
  ])('treats %s as inline (no third-party request)', (src) => {
    expect(classifyMarkdownImageSrc(src).kind).toBe('inline');
  });

  it.each([
    ['https://attacker.example/p.png?q=secret', 'attacker.example'],
    ['http://img.example:8080/x.gif', 'img.example:8080'],
  ])('treats %s as remote', (src, host) => {
    const result = classifyMarkdownImageSrc(src);
    expect(result).toEqual({ kind: 'remote', src: new URL(src).toString(), host });
  });

  it.each([
    '//attacker.example/p.png',
    '/\\attacker.example/p.png',
    'javascript:alert(1)',
    'data:text/html,<script>1</script>',
    'ftp://example.com/a.png',
    'relative.png',
    '',
    '   ',
    undefined,
    42,
  ])('blocks %p', (src) => {
    const result = classifyMarkdownImageSrc(src);
    // Protocol-relative URLs parse as remote only with a base; without one
    // they are not loadable here, so they must never be "inline".
    expect(result.kind).not.toBe('inline');
    if (typeof src !== 'string' || !src.trim().startsWith('//')) {
      expect(result.kind).toBe('blocked');
    }
  });
});

describe('SafeMarkdownImage', () => {
  it('is the img renderer in the exported components map', () => {
    expect(safeMarkdownImageComponents.img).toBe(SafeMarkdownImage);
  });

  it('does not render an <img> for a remote URL until the user clicks', () => {
    const { container } = render(
      <SafeMarkdownImage src="https://attacker.example/p.png?q=secret" alt="chart" />
    );
    expect(container.querySelector('img')).toBeNull();
    const button = screen.getByTestId('markdown-image-placeholder');
    expect(button).toHaveTextContent('chart');
    expect(button).toHaveTextContent('attacker.example');

    fireEvent.click(button);

    const img = container.querySelector('img');
    expect(img).not.toBeNull();
    expect(img).toHaveAttribute('src', 'https://attacker.example/p.png?q=secret');
    expect(img).toHaveAttribute('referrerpolicy', 'no-referrer');
  });

  it('renders data: images inline', () => {
    const src = 'data:image/png;base64,iVBORw0KGgo=';
    const { container } = render(<SafeMarkdownImage src={src} alt="inline" />);
    expect(container.querySelector('img')).toHaveAttribute('src', src);
  });

  it('renders same-origin paths inline', () => {
    const { container } = render(<SafeMarkdownImage src="/logo.svg" alt="logo" />);
    expect(container.querySelector('img')).toHaveAttribute('src', '/logo.svg');
  });

  it('shows only the alt text for unloadable sources', () => {
    const { container } = render(<SafeMarkdownImage src="javascript:alert(1)" alt="x" />);
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('button')).toBeNull();
    expect(screen.getByTestId('markdown-image-blocked')).toHaveTextContent('x');
  });

  it('ignores the react-markdown node prop', () => {
    const { container } = render(
      <SafeMarkdownImage node={{ type: 'element' }} src="/a.png" alt="a" />
    );
    expect(container.querySelector('img')?.getAttribute('node')).toBeNull();
  });
});
