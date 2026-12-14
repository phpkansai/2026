/**
 * ポスターセッション紹介ページ（/poster-session/）のデータ。
 *   1. fortee の採択済みプロポーザルのうち、タイムテーブルの枠を持たないもの（= ポスター。トークは必ず枠を持つ）
 *   2. fortee から1件も取れなければ src/data/posters.yaml
 * 掲載順は fortee の応募順（順不同として扱う）。番号（01, 02, …）はその並び順。
 */
import { localPosters, type LocalPoster } from './data';
import { fetchAcceptedProposals } from './fortee';
import { proposalIdFromUrl } from './timetable';

export interface Poster {
  /** 詳細モーダルを直接開く URL のフラグメントに使う安定した識別子（fortee のプロポーザル UUID） */
  id?: string;
  /** 表示用の通し番号（"01" など） */
  number: string;
  title: string;
  abstract?: string;
  url?: string;
  speaker: { name: string; twitter?: string; avatar_url?: string };
}

const numbered = (items: Omit<Poster, 'number'>[]): Poster[] =>
  items.map((p, i) => ({ ...p, number: String(i + 1).padStart(2, '0') }));

function fromLocal(items: LocalPoster[]): Poster[] {
  return numbered(
    items.map((p) => ({
      id: proposalIdFromUrl(p.url),
      title: p.title,
      abstract: p.abstract?.trim() || undefined,
      url: p.url,
      speaker: { name: p.speaker, twitter: p.speaker_twitter, avatar_url: p.speaker_avatar },
    })),
  );
}

export async function loadPosters(): Promise<Poster[]> {
  const accepted = await fetchAcceptedProposals();
  const posters = accepted.filter((p) => !p.timetable);
  if (posters.length === 0) return fromLocal(localPosters);
  return numbered(
    posters.map((p) => ({
      id: proposalIdFromUrl(p.url) ?? p.uuid,
      title: p.title,
      abstract: p.abstract?.trim() || undefined,
      url: p.url,
      speaker: { name: p.speaker.name, twitter: p.speaker.twitter, avatar_url: p.speaker.avatar_url },
    })),
  );
}

/** 詳細モーダルを直接開く URL のフラグメント（# 無し）。id が無ければ undefined */
export const posterFragment = (p: Pick<Poster, 'id'>) => (p.id ? `poster-${p.id}` : undefined);
