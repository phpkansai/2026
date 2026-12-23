/**
 * おすすめトーク診断の結果OGP画像（/images/yn-questions/<UUID>.png）。
 * 結果に出せるトーク・LT・ポスターすべてについて、ビルド時に1枚ずつ生成する（lib/yn-ogp.ts）。
 */
import type { APIRoute, GetStaticPaths } from 'astro';
import { loadYnTalks, type YnTalk } from '../../../lib/yn';
import { renderYnOgp } from '../../../lib/yn-ogp';

export const getStaticPaths = (async () => {
  const talks = await loadYnTalks();
  return talks.map((talk) => ({ params: { uuid: talk.uuid }, props: { talk } }));
}) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props }) => {
  const png = await renderYnOgp((props as { talk: YnTalk }).talk);
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};
