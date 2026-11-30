/**
 * 実況ページ（/tweet/）のデータ。
 * サイト内タイムテーブル（lib/timetable.ts）のトークを site.yaml の tweet.tracks でトラックごとにまとめ、
 * トークごとに X の投稿画面（intent）の URL を 3 種類作る。
 *   live     … 実況（メンション無し）。ハッシュタグとトーク名だけ
 *   question … 質問（登壇者メンション付き）
 *   thanks   … 感想（登壇者メンション付き）
 * メンションは本文の後ろに置く。X は「@handle」で始まる投稿を返信扱いにして、両方をフォローしている人にしか流さないため。
 * 「いま」「次」「終了」の判定は時刻に依存するので、ビルド時ではなくページの JS で行う（pages/tweet.astro）。
 */
import { site } from './data';
import { loadTimetable, talkFragment, type TimetableItem } from './timetable';

export interface TweetTalk {
  /** fortee のプロポーザル UUID（無いトークは undefined） */
  id?: string;
  title: string;
  speaker?: string;
  /** X のハンドル（@ 無し） */
  twitter?: string;
  /** 開始・終了（epoch ミリ秒。ページの JS で現在時刻と比べる） */
  starts: number;
  ends: number;
  starts_at: string;
  ends_at: string;
  /** サイト内タイムテーブルのトーク詳細（/timetable/#talk-<uuid>）。id が無ければ undefined */
  detail_url?: string;
  intents: { live: string; question: string; thanks: string };
}

export interface TweetTrack {
  key: string;
  label: string;
  /** 「#phpkansai #a」のような表示用の文字列 */
  hashtags: string;
  /** タイムライン（最新順の検索結果）の URL */
  search_url: string;
  /** トラックのタグだけ付けた投稿（トークに紐付けない） */
  post_url: string;
  talks: TweetTalk[];
}

const X = 'https://x.com';

/** 投稿画面を開く URL。text は改行込みでそのまま入る */
export const intentUrl = (text: string) => `${X}/intent/post?text=${encodeURIComponent(text)}`;

/** ハッシュタグの検索結果（最新順）。tags は # 無し */
export const searchUrl = (tags: string[]) =>
  `${X}/search?q=${encodeURIComponent(tags.map((t) => `#${t}`).join(' '))}&src=typed_query&f=live`;

const hashtagLine = (tags: string[]) => tags.map((t) => `#${t}`).join(' ');

/** 長いトーク名を切る（X は全角 140 字まで。タイトルで本文の枝葉を食わないように） */
export function shortTitle(title: string, max = site.tweet.title_max): string {
  const chars = [...title.trim()];
  return chars.length <= max ? chars.join('') : `${chars.slice(0, max - 1).join('')}…`;
}

/** 投稿の初期テキスト。先頭を空行にして、カーソルを置いた位置から書き始められるようにする */
export function intentTexts(talk: Pick<TimetableItem, 'title' | 'speaker'>, tags: string[]) {
  const title = `「${shortTitle(talk.title)}」`;
  const mention = talk.speaker?.twitter ? `@${talk.speaker.twitter} ` : '';
  return {
    live: `\n\n${hashtagLine(tags)}\n${title}`,
    question: `質問です：\n\n${mention}${hashtagLine(tags)}\n${title}`,
    thanks: `\n\n${title}\n${mention}${hashtagLine(tags)}`,
  };
}

function toTweetTalk(i: TimetableItem, tags: string[]): TweetTalk {
  const texts = intentTexts(i, tags);
  const fragment = talkFragment(i);
  return {
    id: i.id,
    title: i.title,
    speaker: i.speaker?.name,
    twitter: i.speaker?.twitter,
    starts: new Date(i.starts_at).getTime(),
    ends: new Date(i.ends_at).getTime(),
    starts_at: i.starts_at,
    ends_at: i.ends_at,
    detail_url: fragment ? `/timetable/#${fragment}` : undefined,
    intents: { live: intentUrl(texts.live), question: intentUrl(texts.question), thanks: intentUrl(texts.thanks) },
  };
}

/** トラックごとのトーク一覧と投稿 URL。トークは開始時刻順。開発用のダミートークは含めない */
export async function loadTweetTracks(): Promise<TweetTrack[]> {
  const items = (await loadTimetable()).filter((i) => i.type === 'talk' && !i.dummy);
  const common = site.tweet.hashtag;
  return site.tweet.tracks.map((t) => {
    const tags = [common, t.tag];
    const talks = items
      .filter((i) => i.track.name === t.track)
      .sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime())
      .map((i) => toTweetTalk(i, tags));
    return {
      key: t.key,
      label: t.label,
      hashtags: hashtagLine(tags),
      search_url: searchUrl(tags),
      post_url: intentUrl(`\n\n${hashtagLine(tags)}`),
      talks,
    };
  });
}

/** 全体用（トラックのタグ無し） */
export function generalLinks() {
  const tags = [site.tweet.hashtag];
  return { hashtags: hashtagLine(tags), search_url: searchUrl(tags), post_url: intentUrl(`\n\n${hashtagLine(tags)}`) };
}
