/**
 * おすすめトーク診断（/yn/）のデータ。
 *
 *   - 質問と分岐は src/data/yn-questions.yaml。「LTを含める」「ポスターセッションを含める」の組み合わせごとに木を1本ずつ（計4本）書く
 *   - 結果に出せるトーク（= 候補）は、サイト内タイムテーブル（lib/timetable.ts）のトークと、ポスター（lib/posters.ts）から作る
 *     どちらも fortee → yaml の順で取得するので、fortee が落ちていても yaml があれば動く
 *     fortee のプロポーザル UUID を持たない枠（招待ランチセッション・ポスターセッションの枠など）は候補にならない
 *   - 種別はタイムテーブルの枠の長さで判定する（LT_MAX_MINUTES 分以下 = LT、それより長い = トーク、枠なし = ポスター）
 *
 * ビルド時に木を検査し、構造の誤り（存在しない質問への参照・ループなど）はエラーでビルドを止める。
 * fortee のデータ次第で変わるもの（候補に無い UUID・木の種別と合わない結果）は警告にとどめる（毎日の自動再ビルドを止めないため）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';
import { loadTimetable } from './timetable';
import { loadPosters } from './posters';

/** この分数以下の枠は LT として扱う */
const LT_MAX_MINUTES = 10;

export type TalkCategory = 'talk' | 'lt' | 'poster';

export const categoryLabel: Record<TalkCategory, string> = {
  talk: 'トーク',
  lt: 'LT',
  poster: 'ポスター',
};

/** 4本の木のキー。チェックボックスの組み合わせと1対1 */
export type TreeKey = 'all' | 'no_lt' | 'no_poster' | 'talk_only';
export const TREE_KEYS: TreeKey[] = ['all', 'no_lt', 'no_poster', 'talk_only'];

/** その木の結果に出してよい種別 */
const allowedCategories: Record<TreeKey, TalkCategory[]> = {
  all: ['talk', 'lt', 'poster'],
  no_lt: ['talk', 'poster'],
  no_poster: ['talk', 'lt'],
  talk_only: ['talk'],
};

/** 回答の行き先。次の質問のキー、または結果のトーク UUID */
export type YnNext = string | { result: string };

export interface YnQuestion {
  text: string;
  yes: YnNext;
  no: YnNext;
}

export interface YnTree {
  start: string;
  questions: Record<string, YnQuestion>;
}

export interface YnConfig {
  title: string;
  description: string;
  lead: string[];
  options: { lt: string; poster: string };
  start_button: string;
  /** スタート画面の下の「使い方」 */
  usage?: {
    title: string;
    steps: { title: string; body: string[]; hashtag?: string }[];
  };
  disclaimer: string;
  result: {
    heading: string;
    heading_shared: string;
    /** サイト内の詳細（タイムテーブル / ポスター紹介ページの詳細モーダル）へのボタン */
    detail_button: string;
    share_button: string;
    share_more_label: string;
    share_text: string;
    copy_button: string;
    copied: string;
    retry_button: string;
    try_button: string;
  };
  ogp: { heading: string; top_catch: string };
  /** 診断への導線の文言（トップ右下のふきだし / タイムテーブル冒頭のカード）。出す・出さないは site.yaml */
  promo?: {
    float?: { catch: string; label: string; hide_days?: number };
    card?: { title: string; body: string; button: string };
  };
  /** 結果ページで 5回に1回くらい出すチケットのお知らせ（components/yn/TicketDialog.astro） */
  ticket_dialog: {
    title: string;
    title_emphasis?: string;
    links: { timetable: string; poster_session: string; tickets: string; calendar?: string };
    /** Googleカレンダーに入れる予定の開始・終了（"HH:MM"、日本時間） */
    calendar?: { start: string; end: string };
    question: string;
    not_yet_button: string;
    bought_button: string;
  };
  trees: Partial<Record<TreeKey, YnTree | null>>;
}

export interface YnTalk {
  uuid: string;
  category: TalkCategory;
  title: string;
  abstract?: string;
  /** fortee のプロポーザルURL */
  url?: string;
  /** サイト内でこのトークを開くURL（タイムテーブルの詳細モーダル / ポスター紹介ページ） */
  siteUrl: string;
  speaker: { name: string; twitter?: string; avatar_url?: string };
  track?: string;
  /** "10:30 – 11:15" */
  timeLabel?: string;
}

export const yn = parse(
  fs.readFileSync(path.resolve(process.cwd(), 'src/data/yn-questions.yaml'), 'utf8'),
) as YnConfig;

/** チェックボックスの状態 → 木のキー（クライアント側の treeKeyOf と同じ規則） */
export function treeKeyOf(includeLt: boolean, includePoster: boolean): TreeKey {
  if (includeLt && includePoster) return 'all';
  if (includePoster) return 'no_lt';
  if (includeLt) return 'no_poster';
  return 'talk_only';
}

const hhmm = (iso: string) =>
  new Date(iso).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tokyo' });

let talksCache: Promise<YnTalk[]> | undefined;

/** 結果に出せるトーク（トーク・LT・ポスター）。タイムテーブル順 → ポスター */
export function loadYnTalks(): Promise<YnTalk[]> {
  talksCache ??= (async () => {
    const [timetable, posters] = await Promise.all([loadTimetable(), loadPosters()]);
    const talks: YnTalk[] = timetable
      .filter((i) => i.type === 'talk' && i.id && !i.dummy && i.speaker)
      .sort((a, b) => a.starts_at.localeCompare(b.starts_at) || a.track.sort - b.track.sort)
      .map((i) => {
        const minutes = (new Date(i.ends_at).getTime() - new Date(i.starts_at).getTime()) / 60000;
        return {
          uuid: i.id as string,
          category: minutes <= LT_MAX_MINUTES ? 'lt' : 'talk',
          title: i.title,
          abstract: i.abstract,
          url: i.url,
          siteUrl: `/timetable/#talk-${i.id}`,
          speaker: { name: i.speaker!.name, twitter: i.speaker!.twitter, avatar_url: i.speaker!.avatar_url },
          track: i.track.name,
          timeLabel: `${hhmm(i.starts_at)} – ${hhmm(i.ends_at)}`,
        };
      });
    const seen = new Set(talks.map((t) => t.uuid));
    for (const p of posters) {
      if (!p.id || seen.has(p.id)) continue;
      seen.add(p.id);
      talks.push({
        uuid: p.id,
        category: 'poster',
        title: p.title,
        abstract: p.abstract,
        url: p.url,
        siteUrl: `/poster-session/#poster-${p.id}`,
        speaker: p.speaker,
      });
    }
    return talks;
  })();
  return talksCache;
}

// ---- 木の検査 ----

const isResult = (n: YnNext): n is { result: string } => typeof n === 'object' && n !== null && 'result' in n;

/** 設定済みの木（質問が1つ以上あるもの）。1本も無ければ診断は「準備中」 */
export function configuredTrees(): Partial<Record<TreeKey, YnTree>> {
  const out: Partial<Record<TreeKey, YnTree>> = {};
  for (const key of TREE_KEYS) {
    const t = yn.trees?.[key];
    if (t && t.questions && Object.keys(t.questions).length > 0) out[key] = t;
  }
  return out;
}

let validated = false;

/**
 * 4本の木を検査する。構造の誤りは Error を投げる。データ由来の問題は console.warn。
 * 1本も設定されていなければ何もしない（準備中）。
 */
export async function validateTrees(): Promise<void> {
  if (validated) return;
  validated = true;
  const trees = configuredTrees();
  if (Object.keys(trees).length === 0) return;

  const errors: string[] = [];
  const warns: string[] = [];
  const talks = await loadYnTalks();
  const byUuid = new Map(talks.map((t) => [t.uuid, t]));

  for (const key of TREE_KEYS) {
    const tree = trees[key];
    if (!tree) {
      errors.push(`trees.${key} がありません（4本すべて必要です）`);
      continue;
    }
    const where = (q: string) => `trees.${key}.questions.${q}`;
    if (!tree.questions[tree.start]) errors.push(`trees.${key}.start "${tree.start}" という質問がありません`);

    const results = new Set<string>();
    for (const [qk, q] of Object.entries(tree.questions)) {
      if (!q || typeof q.text !== 'string' || !q.text.trim()) errors.push(`${where(qk)}.text がありません`);
      for (const k of Object.keys(q ?? {})) {
        if (!['text', 'yes', 'no'].includes(k)) warns.push(`${where(qk)}.${k} は使われないキーです（text / yes / no のどれかの書き間違い？）`);
      }
      for (const ans of ['yes', 'no'] as const) {
        const next = q?.[ans];
        if (next === undefined || next === null || next === '') {
          errors.push(`${where(qk)}.${ans} がありません`);
        } else if (isResult(next)) {
          const uuid = String(next.result).toLowerCase();
          results.add(uuid);
          const talk = byUuid.get(uuid);
          if (!talk) {
            if (talks.length > 0) warns.push(`${where(qk)}.${ans}: ${uuid} は採択済みのトーク・LT・ポスターにありません`);
          } else if (!allowedCategories[key].includes(talk.category)) {
            warns.push(
              `${where(qk)}.${ans}: ${categoryLabel[talk.category]}「${talk.title}」はこの木（${key}）では結果に出せません`,
            );
          }
        } else if (typeof next !== 'string' || !tree.questions[next]) {
          errors.push(`${where(qk)}.${ans}: ${JSON.stringify(next)} という質問がありません（結果なら { result: <UUID> } と書きます）`);
        }
      }
    }

    // ループ検出と到達できない質問
    const reached = new Set<string>();
    const visiting = new Set<string>();
    const visit = (qk: string, trail: string[]) => {
      if (visiting.has(qk)) {
        errors.push(`trees.${key} で質問がループしています: ${[...trail, qk].join(' → ')}`);
        return;
      }
      if (reached.has(qk) || !tree.questions[qk]) return;
      visiting.add(qk);
      reached.add(qk);
      for (const ans of ['yes', 'no'] as const) {
        const next = tree.questions[qk][ans];
        if (typeof next === 'string') visit(next, [...trail, qk]);
      }
      visiting.delete(qk);
    };
    if (tree.questions[tree.start]) visit(tree.start, []);
    for (const qk of Object.keys(tree.questions)) {
      if (!reached.has(qk)) warns.push(`${where(qk)} はどこからもたどり着けません`);
    }

    if (talks.length > 0) {
      const candidates = talks.filter((t) => allowedCategories[key].includes(t.category));
      const never = candidates.filter((t) => !results.has(t.uuid));
      console.log(
        `[yn] trees.${key}: 質問${Object.keys(tree.questions).length}問、結果${results.size}件（対象${candidates.length}件中。結果に出ないもの${never.length}件）`,
      );
    }
  }

  for (const w of warns) console.warn(`[yn] ${w}`);
  if (talks.length === 0) console.warn('[yn] 結果に出せるトークが0件です（fortee / timetable.yaml / posters.yaml を確認してください）');
  if (errors.length > 0) {
    throw new Error(`src/data/yn-questions.yaml に誤りがあります:\n  - ${errors.join('\n  - ')}`);
  }
}

/** クライアントに渡す木（質問文と行き先だけ。結果は UUID の小文字） */
export function clientTrees(): Partial<Record<TreeKey, YnTree>> {
  const trees = configuredTrees();
  const norm = (n: YnNext): YnNext => (isResult(n) ? { result: String(n.result).toLowerCase() } : n);
  return Object.fromEntries(
    Object.entries(trees).map(([k, t]) => [
      k,
      {
        start: t.start,
        questions: Object.fromEntries(
          Object.entries(t.questions).map(([qk, q]) => [qk, { text: q.text, yes: norm(q.yes), no: norm(q.no) }]),
        ),
      },
    ]),
  );
}
