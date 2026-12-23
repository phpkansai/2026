import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';

const DATA_DIR = path.resolve(process.cwd(), 'src/data');

function loadYaml<T>(file: string): T {
  const raw = fs.readFileSync(path.join(DATA_DIR, file), 'utf8');
  return parse(raw) as T;
}

export interface SponsorTier {
  id: string;
  label: string;
  columns: number;
  /** fortee のプラン名（name / name_en）のうち、このランクとして扱うもの。省略時は id と label */
  plans?: string[];
}

export interface CtaLink {
  label: string;
  /** "#xxx" ならページ内スクロール、"/xxx/" ならサイト内の別ページ、http で始まれば外部リンク */
  href: string;
}

export interface RecruitItem {
  icon: 'proposal' | 'sponsor' | 'request' | string;
  title: string;
  /** open（募集中・上段に大きく） / closed（受付終了・下段に小さく）。省略時は open */
  status?: 'open' | 'closed';
  deadline?: string;
  description?: string;
  /** open のカードのタイトル上に出す目立つラベル（例: 締切延長） */
  badge?: string;
  /** open のカード内に「受付終了」バッジ付きで出す、すでに締め切った対象（例: 一部プランだけ募集を続けるとき） */
  closed_note?: string;
  button: string;
  url: string;
  /** open のカードを1列で横いっぱいに表示する */
  wide?: boolean;
}

/** 実況ページのトラック。track はタイムテーブルのトラック名、tag はトラックのハッシュタグ（# 無し）、key は ?track= の値 */
export interface TweetTrackConfig {
  key: string;
  track: string;
  label: string;
  tag: string;
  /** トーク後フィードバックの Google フォーム（viewform の URL、クエリ無し）。無ければ「感想を送る」は X を開く */
  feedback_form?: string;
}

/** トーク後の 1 分フィードバック（Google フォーム） */
export interface TweetFeedbackConfig {
  /** フォームの「トーク」の質問の entry ID（「登壇者名 | トーク名」で選択済みにする） */
  entry: string;
  /** この分数以下のトークは LT として lt_form を開く */
  lt_max_min: number;
  lt_form?: string;
  /** 「感想を送る」ボタンの下に出す一言 */
  note: string;
}

export interface TweetConfig {
  title: string;
  lead: string;
  /** リード文の下のページ内リンクの文言 */
  jump: { speakers: string; guide: string };
  /** 共通ハッシュタグ（# 無し） */
  hashtag: string;
  tracks: TweetTrackConfig[];
  /** 投稿画面に入れるトーク名の最大文字数 */
  title_max: number;
  feedback: TweetFeedbackConfig;
  general: { title: string; body: string; button: string };
  guide_title: string;
  guide: string[];
  question_note: string;
  speakers: { title: string; items: string[] };
}

export interface SiteConfig {
  url: string;
  event: {
    name: string;
    name_en: string;
    date_label: string;
    date_iso: string;
    description: string;
  };
  venue: {
    name: string;
    postal: string;
    address: string;
    access: string;
    map_embed_url: string;
    map_link_url: string;
  };
  fortee: { slug: string; base_url: string };
  cta: {
    /** ヒーローの主ボタン（ピンク塗り）。ナビ末尾のリンクにも使う */
    primary: CtaLink;
    /** ヒーローの副ボタン（白抜き）。1つでも複数でもよい。省略すると出ない */
    secondary?: CtaLink | CtaLink[];
  };
  links: {
    proposal: string;
    timetable_external: string;
    x: string;
    note: string;
  };
  analytics: { gtm_container_id?: string; ga_measurement_id?: string };
  redirects: Record<string, string>;
  sections: {
    news: boolean;
    note_articles: boolean;
    proposal: boolean;
    sponsors: boolean;
    speakers: boolean;
    individual_sponsors: boolean;
    staff: boolean;
    recruit: boolean;
    tickets: boolean;
    timetable_section: boolean;
  };
  /** ヘッダーのメニューに出すリンク（開催概要・行動規範・cta.primary は常に出る） */
  nav: {
    timetable: boolean;
    /** ナビの「実況」リンク（/tweet/ ページ自体は常に生成） */
    tweet: boolean;
    sponsors: boolean;
    staff: boolean;
  };
  preview?: { dummy_data?: boolean };
  timetable: {
    mode: 'auto' | 'internal' | 'external';
    title: string;
    button_external: string;
    button_internal: string;
    note?: string;
  };
  /** ポスターセッション紹介ページ（/poster-session/）の文言 */
  poster_session: {
    title: string;
    description: string;
    lead: string[];
    time_label: string;
    venue: string;
    note?: string;
    fortee_button: string;
    empty: string;
  };
  /** 実況ページ（/tweet/）。lib/tweet.ts 参照 */
  tweet: TweetConfig;
  news: { limit: number };
  note_articles: { limit: number; more_label?: string };
  message: {
    title: string;
    lead: string[];
    pillars: { title: string; body: string }[];
    body: string[];
    signature: string[];
  };
  overview: {
    eligibility: { label: string; body: string[] };
    show_venue_card: boolean;
  };
  tickets: {
    title: string;
    /** 空のあいだは購入ボタンの代わりに sale_notice を表示 */
    peatix_url: string;
    button: string;
    sale_notice?: string;
    sticker_deadline_label: string;
    /** 延長前の期限。あれば取り消し線付きで併記する */
    sticker_deadline_old_label?: string;
    regular: { title: string; price: string };
    invite: {
      title: string;
      price: string;
      discount_label: string;
      min_quantity: number;
      link_label: string;
      page: string;
    };
    party_ticket?: boolean;
    /** PHPerシールの説明ページ（/phper-sticker/）と画像投稿フォーム */
    phper_sticker: {
      page: string;
      link_label: string;
      deadline_label: string;
      /** 延長前の期限。あれば取り消し線付きで併記する */
      deadline_old_label?: string;
      /** 空のあいだはフォームボタンを「準備中」にする */
      form_url: string;
      form_button: string;
    };
  };
  recruit: {
    title: string;
    /** open のカードが1つも無いときの見出し */
    title_closed?: string;
    /** open のカードが1つも無いときの見出し下の一文（改行可） */
    lead_closed?: string;
    /** closed カードのバッジと下段の小見出し */
    closed_label?: string;
    items: RecruitItem[];
  };
  proposal: { title: string; body: string; button_label: string };
  proposal_countdown: {
    deadline: string;
    deadline_label: string;
    grace_minutes: number;
    about: string[];
    theme: string;
    requestalk: { body: string; link_label: string; url: string };
  };
  sponsor_tiers: SponsorTier[];
  sponsors: { title: string; description: string[]; empty: string };
  individual_sponsors: { title: string; description: string[]; plans: string[] };
  speakers: { title: string; description: string[] };
  staff: { title: string; description: string[]; empty: string };
  footer: {
    organizers: { label: string; url?: string }[];
    organizer_note: string;
    organizer_note_link?: { label: string; url: string };
    copyright: string;
    past_events: { label: string; url: string }[];
  };
}

/**
 * sponsors.yaml の1件。fortee に同名のスポンサーがいればロゴ・URLの補完に使い、
 * いなければそのまま追加表示する。
 */
export interface SponsorEntry {
  name: string;
  tier: string;
  url?: string;
  logo?: string;
}

export interface LocalNews {
  date: string;
  title: string;
  url?: string;
}

/**
 * timetable.yaml の1件。fortee のタイムテーブルが空のときに使うサイト独自のタイムテーブル。
 * start / end は "10:30" のような時刻（日付は event.date_iso）か ISO 8601 の日時。
 */
export interface LocalTimetableItem {
  track: string;
  start: string;
  end: string;
  title: string;
  /** talk（トーク） / timeslot（休憩・オープニングなどの枠）。省略時は speaker があれば talk */
  type?: 'talk' | 'timeslot';
  speaker?: string;
  /** X のハンドル（@ 無し） */
  speaker_twitter?: string;
  /** スピーカーのアイコン画像URL（任意。fortee の画像URLなど） */
  speaker_avatar?: string;
  abstract?: string;
  url?: string;
  /**
   * タグ名（任意。例: ["初登壇", "初心者向け"]）。
   * 普段は書かなくてよい。url が fortee のトークと一致すれば fortee のタグがビルド時に付く（lib/timetable.ts）。
   * 書いた場合はこちらが優先され、色は fortee の同名タグから引く
   */
  tags?: string[];
}

export interface StaffLeader {
  /** 表示する役職名（バッジ） */
  role: string;
  /** X のハンドル（@ 無し）。fortee のスタッフのうちこのハンドルの人をこの役職として先頭に出す */
  twitter: string;
}

export interface StaffConfig {
  leaders: StaffLeader[];
  /** fortee のグループ名 → サイト上の表記 */
  rename?: Record<string, string>;
  role_order: string[];
  extra: { name: string; role?: string; url?: string; image?: string }[];
  hide: string[];
}

/** lunch-session.yaml（招待ランチセッション特設ページ /lunch-session/ の文言） */
export interface LunchSessionSpeaker {
  /** 画像ファイル名（src/assets/lunch-session/<key>.png など） */
  key: string;
  name: string;
  /** ヒーローの顔写真の下に出す短い肩書き */
  short_role: string;
  /** 登壇者カードのラベル */
  role: string;
  /** 名前の下に出す一言（この人から何が聞けるか） */
  catch?: string;
  /** X のプロフィールURL */
  x?: string;
  /** 参加形態の補足（例: "オンライン参加"）。ヒーローと登壇者カードにバッジで出す。会場に来る人は書かない */
  attendance?: string;
  /** ローカル画像が無いときに使う画像URL */
  image?: string;
}

export interface LunchSessionConfig {
  title: string;
  description: string;
  cta: {
    button: string;
    button_short: string;
    /** {price} は tickets.regular.price に置き換える */
    note: string;
  };
  hero: {
    eyebrow: string;
    /** \n で改行 */
    title: string;
    lead: string[];
    facts: string[];
  };
  speakers: {
    label: string;
    title: string;
    lead?: string;
    items: LunchSessionSpeaker[];
    closing?: string;
  };
  topics: {
    label: string;
    title: string;
    items: { title: string; body: string }[];
  };
  background: {
    label: string;
    title: string;
    steps: { title: string; body: string }[];
    closing: string[];
  };
  audience: {
    label: string;
    title: string;
    items: string[];
  };
  info: {
    label: string;
    title: string;
    format_label: string;
    format: string;
    time_label: string;
    time: string;
    /** お弁当（別売り）の案内。空なら行ごと出さない */
    bento_label?: string;
    bento?: string;
    body: string[];
    /** 空なら出さない */
    notice?: string;
    /** お誘いチケットへの誘導。空なら出さない */
    invite_note?: string;
  };
}

export const site = loadYaml<SiteConfig>('site.yaml');
export const sponsors = loadYaml<SponsorEntry[]>('sponsors.yaml') ?? [];
export const localNews = loadYaml<LocalNews[]>('news.yaml') ?? [];
export const staffConfig = loadYaml<StaffConfig>('staff.yaml');
export const localTimetable = loadYaml<LocalTimetableItem[]>('timetable.yaml') ?? [];
export const lunchSession = loadYaml<LunchSessionConfig>('lunch-session.yaml');

/**
 * posters.yaml の1件。fortee からポスターセッションの採択一覧が取れないときの控え（lib/posters.ts）。
 */
export interface LocalPoster {
  title: string;
  speaker: string;
  speaker_twitter?: string;
  speaker_avatar?: string;
  url?: string;
  abstract?: string;
}
export const localPosters = loadYaml<LocalPoster[]>('posters.yaml') ?? [];
