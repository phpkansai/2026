/**
 * おすすめトーク診断の結果OGP画像（1200x630 PNG）をビルド時に生成する。
 *   satori で SVG（文字はパスに変換済み）を作り、sharp で PNG にする。
 *   ビルド環境には日本語フォントが無いので、src/assets/fonts/ に同梱したフォントを使う（scripts/subset-ogp-font.py 参照）。
 *   スピーカーのアバターはビルド時に取得する。取れなければ名前の頭文字の丸で代用する。
 */
import fs from 'node:fs';
import path from 'node:path';
import satori from 'satori';
import sharp from 'sharp';
import { site } from './data';
import { categoryLabel, yn, type YnTalk } from './yn';

const W = 1200;
const H = 630;
const PURPLE = '#8568cd';
const PURPLE_DEEP = '#4b3689';
const PINK = '#ff4d8b';
const BG = '#fdeffc';
/** 種別バッジの色（結果ページの .res__badge と同じ） */
const BADGE = { talk: PINK, lt: PURPLE, poster: '#2bb3a3' } as const;
const TEXT = '#2b2538';
const MUTED = '#6b6478';

const root = process.cwd();
const font = fs.readFileSync(path.join(root, 'src/assets/fonts/NotoSansJP-Bold.subset.otf'));
const mascotSvg = fs.readFileSync(path.join(root, 'public/images/footer-mascot.svg'));
const mascot = `data:image/svg+xml;base64,${mascotSvg.toString('base64')}`;

/** satori に渡す要素（React を使わないので素のオブジェクトで組む） */
type Node = { type: string; props: Record<string, unknown> & { style?: Record<string, unknown>; children?: unknown } };
const h = (type: string, style: Record<string, unknown>, children?: unknown, extra: Record<string, unknown> = {}): Node => ({
  type,
  props: { style, children, ...extra },
});

async function avatarDataUri(url?: string): Promise<string | undefined> {
  if (!url) return undefined;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const png = await sharp(Buffer.from(await res.arrayBuffer())).resize(144, 144, { fit: 'cover' }).png().toBuffer();
    return `data:image/png;base64,${png.toString('base64')}`;
  } catch (e) {
    console.warn(`[yn-ogp] アバターの取得に失敗しました（頭文字で代用）: ${url}: ${(e as Error).message}`);
    return undefined;
  }
}

/** タイトルの長さで文字サイズを決める（3行に収まるように） */
const titleSize = (title: string) => (title.length <= 24 ? 60 : title.length <= 40 ? 52 : title.length <= 60 ? 44 : 38);

export async function renderYnOgp(talk: YnTalk): Promise<Buffer> {
  const avatar = await avatarDataUri(talk.speaker.avatar_url);
  const initial = talk.speaker.name.trim().charAt(0);

  const tree = h(
    'div',
    { width: W, height: H, display: 'flex', background: BG, padding: 36, fontFamily: 'NotoSansJP' },
    h(
      'div',
      {
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        width: W - 72,
        height: H - 72,
        boxSizing: 'border-box',
        background: '#ffffff',
        borderRadius: 32,
        border: `6px solid ${PURPLE}`,
        padding: '44px 60px 40px',
      },
      [
        h('div', { display: 'flex', fontSize: 34, color: PURPLE }, yn.ogp.heading),
        h(
          'div',
          { display: 'flex', marginTop: 24 },
          h(
            'div',
            { display: 'flex', background: BADGE[talk.category], color: '#ffffff', fontSize: 26, padding: '4px 22px', borderRadius: 999 },
            categoryLabel[talk.category],
          ),
        ),
        h(
          'div',
          {
            display: 'block',
            marginTop: 18,
            fontSize: titleSize(talk.title),
            lineHeight: 1.35,
            color: TEXT,
            lineClamp: 3,
            maxWidth: 1000,
          },
          talk.title,
        ),
        h(
          'div',
          { display: 'flex', alignItems: 'center', marginTop: 'auto', gap: 20 },
          [
            avatar
              ? h('img', { width: 80, height: 80, borderRadius: 999 }, undefined, { src: avatar, width: 80, height: 80 })
              : h(
                  'div',
                  {
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: 80,
                    height: 80,
                    borderRadius: 999,
                    background: PURPLE,
                    color: '#ffffff',
                    fontSize: 36,
                  },
                  initial,
                ),
            h('div', { display: 'flex', flexDirection: 'column' }, [
              h('div', { display: 'flex', fontSize: 32, color: TEXT }, talk.speaker.name),
              talk.speaker.twitter
                ? h('div', { display: 'flex', fontSize: 24, color: MUTED }, `@${talk.speaker.twitter}`)
                : h('div', { display: 'flex' }),
            ]),
          ],
        ),
        h(
          'div',
          { display: 'flex', marginTop: 22, fontSize: 24, color: PURPLE_DEEP },
          `${site.event.name}　${site.event.date_label}`,
        ),
        h('img', { position: 'absolute', right: 40, bottom: 28, width: 190, height: 98 }, undefined, {
          src: mascot,
          width: 190,
          height: 98,
        }),
      ],
    ),
  );

  const svg = await satori(tree as never, {
    width: W,
    height: H,
    fonts: [{ name: 'NotoSansJP', data: font, weight: 700, style: 'normal' }],
  });
  return sharp(Buffer.from(svg)).png().toBuffer();
}
