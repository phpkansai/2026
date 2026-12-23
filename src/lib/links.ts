/**
 * リンクの開き方の共通ルール。
 *   - 外部リンク（http(s) で始まり、自サイト site.url 以外）… 新しいタブで開く（target="_blank"）
 *   - それ以外（"#xxx" のページ内、"/xxx/" のサイト内ページ、自サイトの絶対URL）… 同じタブでページ遷移
 * 使い方: <a href={url} {...linkAttrs(url)}>
 */
import { site } from './data';

export function isExternal(href: string | undefined | null): boolean {
  if (!href || !/^https?:\/\//i.test(href)) return false;
  return !href.startsWith(site.url);
}

export function linkAttrs(href: string | undefined | null): { target?: string; rel?: string } {
  return isExternal(href) ? { target: '_blank', rel: 'noopener noreferrer' } : {};
}
