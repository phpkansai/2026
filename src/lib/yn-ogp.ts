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
/** 色はロゴ（components/yn/YnLogo.astro）と診断ページ（styles/yn.css）に合わせる */
const INK = '#2b2538';
const PURPLE = '#8568cd';
const PURPLE_DEEP = '#6a4fb3';
const PINK = '#ff4d8b';
const YELLOW = '#ffd23f';
const BG = '#fdeffc';
/** 下の余白。X でシェアすると画像の左下にサイトのタイトルが重なるので、カードの中身と重ならないよう広めに取る */
const PAD_BOTTOM = 64;
/** 種別の札の色（結果ページの .res__badge と同じ）。[背景, 文字] */
const BADGE = { talk: [PINK, '#ffffff'], lt: [PURPLE, '#ffffff'], poster: [YELLOW, INK] } as const;
const MUTED = '#6b6478';

/** SVG を data URI にする（ふきだしや背景の飾り。文字は入れず、文字は satori 側で重ねる） */
const svgUri = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
const SPARK = 'M12 1 L14.6 9.4 L23 12 L14.6 14.6 L12 23 L9.4 14.6 L1 12 L9.4 9.4 Z';
const sparkUri = (fill: string) => svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${SPARK}" fill="${fill}"/></svg>`);
const dotUri = (fill: string) => svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="5" fill="${fill}"/></svg>`);
const waveUri = (stroke: string) =>
  svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 20"><path d="M2 10 Q8 2 14 10 T26 10 T38 10" fill="none" stroke="${stroke}" stroke-width="4" stroke-linecap="round"/></svg>`);
const triUri = (stroke: string) =>
  svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M10 2 L18 17 L2 17 Z" fill="none" stroke="${stroke}" stroke-width="3" stroke-linejoin="round"/></svg>`);
/** ロゴの YES / NO のふきだし（影は同じ形を紺でずらして重ねる） */
const yesBubble = svgUri(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 160"><path transform="translate(6 7)" d="M48 8 H182 A40 40 0 0 1 222 48 V70 A40 40 0 0 1 182 110 H92 L52 142 L60 110 H48 A40 40 0 0 1 8 70 V48 A40 40 0 0 1 48 8 Z" fill="${INK}" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><path d="M48 8 H182 A40 40 0 0 1 222 48 V70 A40 40 0 0 1 182 110 H92 L52 142 L60 110 H48 A40 40 0 0 1 8 70 V48 A40 40 0 0 1 48 8 Z" fill="${PINK}" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/></svg>`,
);
const noBubble = svgUri(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 150"><path transform="translate(6 7)" d="M44 8 H156 A36 36 0 0 1 192 44 V64 A36 36 0 0 1 156 100 H150 L142 132 L112 100 H44 A36 36 0 0 1 8 64 V44 A36 36 0 0 1 44 8 Z" fill="${INK}" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><path d="M44 8 H156 A36 36 0 0 1 192 44 V64 A36 36 0 0 1 156 100 H150 L142 132 L112 100 H44 A36 36 0 0 1 8 64 V44 A36 36 0 0 1 44 8 Z" fill="${YELLOW}" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/></svg>`,
);

const root = process.cwd();
/** 文字はロゴと同じ M PLUS Rounded 1c（Black）。それに無い漢字は Noto Sans JP（Bold）で表示する（satori は fonts の順に探す） */
const fontRounded = fs.readFileSync(path.join(root, 'src/assets/fonts/MPLUSRounded1c-Black.subset.ttf'));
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
const titleSize = (title: string) => (title.length <= 24 ? 52 : title.length <= 40 ? 46 : title.length <= 60 ? 40 : 36);

export async function renderYnOgp(talk: YnTalk): Promise<Buffer> {
  const avatar = await avatarDataUri(talk.speaker.avatar_url);
  const initial = talk.speaker.name.trim().charAt(0);

  const [badgeBg, badgeFg] = BADGE[talk.category];
  /** 背景の飾り（位置・大きさ・回転） */
  const decor = (src: string, left: number, top: number, size: number, rotate = 0, height = size) =>
    h('img', { position: 'absolute', left, top, width: size, height, transform: `rotate(${rotate}deg)` }, undefined, {
      src,
      width: size,
      height,
    });

  const tree = h(
    'div',
    {
      position: 'relative',
      width: W,
      height: H,
      display: 'flex',
      flexDirection: 'column',
      background: BG,
      boxSizing: 'border-box',
      padding: `26px 44px ${PAD_BOTTOM}px`,
      fontFamily: 'MPLUSRounded',
      fontWeight: 900,
      color: INK,
    },
    [
      decor(sparkUri(PINK), 14, 14, 30, -10),
      decor(dotUri(PURPLE), 560, 22, 14),
      decor(sparkUri(YELLOW), 820, 18, 32, 12),
      decor(waveUri(PINK), 14, 590, 56, -8, 28),
      decor(triUri(PURPLE), 1160, 300, 24, 20),
      decor(dotUri(PINK), 1166, 590, 16),

      // 見出し：ふきだし ＋ 大会名 ＋ 「おすすめトーク診断」 ＋ 日付の札
      h('div', { display: 'flex', alignItems: 'center', width: W - 88, height: 128 }, [
        h('div', { position: 'relative', display: 'flex', width: 176, height: 124, flexShrink: 0 }, [
          h('img', { position: 'absolute', left: 0, top: 0, width: 120, height: 80, transform: 'rotate(-10deg)' }, undefined, {
            src: yesBubble,
            width: 120,
            height: 80,
          }),
          h(
            'div',
            { position: 'absolute', left: 6, top: 8, width: 110, display: 'flex', justifyContent: 'center', fontSize: 28, color: '#ffffff', transform: 'rotate(-10deg)' },
            'YES!',
          ),
          h('img', { position: 'absolute', left: 70, top: 48, width: 104, height: 74, transform: 'rotate(9deg)' }, undefined, {
            src: noBubble,
            width: 104,
            height: 74,
          }),
          h(
            'div',
            { position: 'absolute', left: 72, top: 56, width: 96, display: 'flex', justifyContent: 'center', fontSize: 25, color: INK, transform: 'rotate(9deg)' },
            'NO?',
          ),
        ]),
        h('div', { display: 'flex', flexDirection: 'column', marginLeft: 18, transform: 'rotate(-2deg)' }, [
          h('div', { display: 'flex', fontSize: 24, color: PURPLE_DEEP, letterSpacing: 1 }, site.event.name),
          h('div', { display: 'flex', fontSize: 58, lineHeight: 1.15, color: INK, textShadow: `5px 5px 0 ${PINK}` }, yn.title),
        ]),
        h(
          'div',
          {
            display: 'flex',
            marginLeft: 'auto',
            padding: '6px 16px',
            background: YELLOW,
            border: `4px solid ${INK}`,
            borderRadius: 12,
            boxShadow: `4px 4px 0 ${INK}`,
            fontSize: 24,
            transform: 'rotate(4deg)',
          },
          site.event.date_label,
        ),
      ]),

      // 結果のカード
      h(
        'div',
        {
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          // 幅・高さを明示する（satori は親の padding を引かないことがある）。影の 10px 分を残す
          width: W - 88 - 10,
          height: H - 26 - PAD_BOTTOM - 128 - 14,
          boxSizing: 'border-box',
          marginTop: 14,
          background: '#ffffff',
          border: `6px solid ${INK}`,
          borderRadius: 30,
          boxShadow: `10px 10px 0 ${INK}`,
          padding: '26px 44px 26px',
        },
        [
          h('div', { display: 'flex', alignItems: 'center', justifyContent: 'space-between' }, [
            h('div', { display: 'flex', fontSize: 28, color: PURPLE_DEEP }, yn.ogp.heading),
            h(
              'div',
              {
                display: 'flex',
                background: badgeBg,
                color: badgeFg,
                fontSize: 26,
                padding: '2px 22px',
                border: `4px solid ${INK}`,
                borderRadius: 999,
                boxShadow: `3px 3px 0 ${INK}`,
                transform: 'rotate(-3deg)',
              },
              categoryLabel[talk.category],
            ),
          ]),
          h(
            'div',
            {
              display: 'block',
              marginTop: 14,
              fontSize: titleSize(talk.title),
              lineHeight: 1.35,
              color: INK,
              lineClamp: 3,
              maxWidth: 1010,
            },
            talk.title,
          ),
          h('div', { display: 'flex', alignItems: 'center', marginTop: 'auto', gap: 20 }, [
            avatar
              ? h('img', { width: 76, height: 76, borderRadius: 999, border: `4px solid ${INK}` }, undefined, { src: avatar, width: 76, height: 76 })
              : h(
                  'div',
                  {
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: 76,
                    height: 76,
                    borderRadius: 999,
                    border: `4px solid ${INK}`,
                    background: PURPLE,
                    color: '#ffffff',
                    fontSize: 34,
                  },
                  initial,
                ),
            h('div', { display: 'flex', flexDirection: 'column' }, [
              h('div', { display: 'flex', fontSize: 30, color: INK }, talk.speaker.name),
              talk.speaker.twitter
                ? h('div', { display: 'flex', fontSize: 22, color: MUTED }, `@${talk.speaker.twitter}`)
                : h('div', { display: 'flex' }),
            ]),
          ]),
          h('img', { position: 'absolute', right: 30, bottom: 22, width: 170, height: 88 }, undefined, {
            src: mascot,
            width: 170,
            height: 88,
          }),
          h('img', { position: 'absolute', right: -24, top: -26, width: 48, height: 48, transform: 'rotate(12deg)' }, undefined, {
            src: svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 26 26"><path d="${SPARK}" fill="${YELLOW}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/></svg>`),
            width: 48,
            height: 48,
          }),
        ],
      ),
    ],
  );

  const svg = await satori(tree as never, {
    width: W,
    height: H,
    fonts: [
      { name: 'MPLUSRounded', data: fontRounded, weight: 900, style: 'normal' },
      { name: 'NotoSansJP', data: font, weight: 700, style: 'normal' },
    ],
  });
  return sharp(Buffer.from(svg)).png().toBuffer();
}

/**
 * 診断トップ（/yn/）のOGP画像。ロゴ（ふきだし ＋ 「おすすめトーク診断」）を大きく置き、下の帯にキャッチコピーを入れる。
 * 位置や大きさはデザインのモックアップ（1200x630）の値に合わせている。
 */
export async function renderYnTopOgp(): Promise<Buffer> {
  const AREA_H = 530; // 帯より上
  const decor = (src: string, left: number, top: number, size: number, rotate = 0, height = size) =>
    h('img', { position: 'absolute', left, top, width: size, height, transform: `rotate(${rotate}deg)` }, undefined, {
      src,
      width: size,
      height,
    });
  /** ふきだし（影の分だけ大きい SVG）と文字を、回転する箱にまとめる。s は viewBox からの縮尺 */
  const bubble = (o: {
    src: string; left: number; top: number; w: number; h: number; vbW: number; vbH: number; s: number; rotate: number;
    text: string; fontSize: number; color: string; baseline: number;
  }) =>
    h('div', { position: 'absolute', left: o.left, top: o.top, width: o.w, height: o.h, display: 'flex', transform: `rotate(${o.rotate}deg)` }, [
      h('img', { position: 'absolute', left: 0, top: 0, width: o.vbW * o.s, height: o.vbH * o.s }, undefined, {
        src: o.src,
        width: o.vbW * o.s,
        height: o.vbH * o.s,
      }),
      h(
        'div',
        {
          position: 'absolute',
          left: 0,
          top: o.baseline - o.fontSize * 0.86,
          width: o.w,
          display: 'flex',
          justifyContent: 'center',
          fontSize: o.fontSize,
          lineHeight: 1,
          color: o.color,
        },
        o.text,
      ),
    ]);
  const yesS = 218 / 230;
  const noS = 190 / 200;
  const BUBBLES_TOP = 36 + (AREA_H - 36 - 28 - 256) / 2;
  const TEXT_H = 49 + 10 + 178 * 0.99 * 2;
  const TEXT_TOP = 36 + (AREA_H - 36 - 28 - TEXT_H) / 2;

  const tree = h(
    'div',
    { position: 'relative', width: W, height: H, display: 'flex', background: BG, fontFamily: 'MPLUSRounded', fontWeight: 900, color: INK },
    [
      decor(sparkUri(YELLOW), 1110, 34, 40, 12),
      decor(dotUri(PINK), 1050, 490, 18),
      decor(triUri(PURPLE), 200, 482, 26, -15),
      decor(waveUri(PINK), 30, 470, 60, -8, 30),
      decor(dotUri(PURPLE), 380, 28, 14),
      decor(sparkUri(PINK), 20, 24, 28, -10),
      decor(dotUri(PURPLE), 1150, 200, 12),
      decor(triUri(YELLOW), 1132, 482, 30, 20),

      // YES / NO のふきだし（304x256 の箱の中）
      h('div', { position: 'absolute', left: 28, top: BUBBLES_TOP, width: 304, height: 256, display: 'flex' }, [
        bubble({ src: yesBubble, left: 0, top: 9, w: 218, h: 142, vbW: 240, vbH: 160, s: yesS, rotate: -10, text: 'YES!', fontSize: 56 * yesS, color: '#ffffff', baseline: 79 * yesS }),
        bubble({ src: noBubble, left: 304 - 190, top: 256 - 133, w: 190, h: 133, vbW: 210, vbH: 150, s: noS, rotate: 9, text: 'NO?', fontSize: 50 * noS, color: INK, baseline: 73 * noS }),
      ]),

      // 大会名 ＋ 「おすすめ / トーク診断」
      h(
        'div',
        { position: 'absolute', left: 28 + 304 + 16 - 84, top: TEXT_TOP, display: 'flex', flexDirection: 'column', gap: 10, transform: 'rotate(-3deg)' },
        [
          h('div', { display: 'flex', fontSize: 34, letterSpacing: 34 * 0.06, color: PURPLE_DEEP }, site.event.name),
          h('div', { position: 'relative', display: 'flex', flexDirection: 'column', alignSelf: 'flex-start' }, [
            h('div', { display: 'flex', fontSize: 178, lineHeight: 0.99, letterSpacing: 178 * 0.02, color: INK, textShadow: `8px 8px 0 ${PINK}` }, 'おすすめ'),
            h('div', { display: 'flex', fontSize: 178, lineHeight: 0.99, letterSpacing: 178 * 0.02, color: INK, textShadow: `8px 8px 0 ${PINK}` }, 'トーク診断'),
            h('img', { position: 'absolute', right: -40, top: -22, width: 56, height: 56 }, undefined, {
              src: svgUri(
                `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 56 56"><path d="M8 34 L20 28 M18 14 L26 22 M34 6 L34 18" stroke="${PINK}" stroke-width="6" stroke-linecap="round"/></svg>`,
              ),
              width: 56,
              height: 56,
            }),
          ]),
        ],
      ),

      // 下の帯
      h(
        'div',
        {
          position: 'absolute',
          left: 0,
          top: AREA_H,
          width: W,
          height: H - AREA_H,
          boxSizing: 'border-box',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '0 48px',
          background: '#4b3689',
          borderTop: `6px solid ${INK}`,
          fontSize: 34,
          letterSpacing: 34 * 0.04,
          color: '#ffffff',
        },
        yn.ogp.top_catch,
      ),
    ],
  );

  const svg = await satori(tree as never, {
    width: W,
    height: H,
    fonts: [
      { name: 'MPLUSRounded', data: fontRounded, weight: 900, style: 'normal' },
      { name: 'NotoSansJP', data: font, weight: 700, style: 'normal' },
    ],
  });
  return sharp(Buffer.from(svg)).png().toBuffer();
}
