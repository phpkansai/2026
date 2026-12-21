/**
 * おすすめトーク診断のトップ（/yn/）のOGP画像（/images/yn-questions/top.png）。ビルド時に生成する（lib/yn-ogp.ts）。
 */
import type { APIRoute } from 'astro';
import { renderYnTopOgp } from '../../../lib/yn-ogp';

export const GET: APIRoute = async () => {
  const png = await renderYnTopOgp();
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};
