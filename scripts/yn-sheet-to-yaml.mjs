#!/usr/bin/env node
/**
 * おすすめトーク診断のスプレッドシート（1行 = 1件の結果までの道筋）から、
 * src/data/yn-questions.yaml の trees を作り直す。
 *
 * 使い方（各シートを「ファイル → ダウンロード → CSV / TSV」したファイルを渡す。Sheets API の values の JSON も可）:
 *   node scripts/yn-sheet-to-yaml.mjs \
 *     --all 全トーク.csv \
 *     --no_lt 通常トーク＋ポスター.csv \
 *     --no_poster 通常トーク＋LT.csv \
 *     --talk_only 通常トークのみ.csv
 *
 * シートの形式（1行目は見出し）:
 *   1問目 | 1問目の回答 | 2問目 | 2問目の回答 | … | 6問目の回答 | UUID | トーク名 | … | タイプ | …
 *   - 回答は Yes / No。質問が空のところで道筋が終わり、その行の UUID が結果になる
 *   - 同じ回答の並び（例: 1問目 No → 2問目 Yes）の先にある質問は、どの行でも同じ文言でなければならない
 *   - すべての質問に Yes と No の両方の行き先が必要
 *
 * 質問のキーは回答の並びから作る（q = 1問目、qN = 1問目 No の次、qNY = その次で Yes …）。GTM の question_id にもこれが入る。
 * 誤りがあれば一覧を出して終了し、yaml は書き換えない。
 */
import fs from 'node:fs';
import path from 'node:path';

const TREE_ORDER = ['all', 'no_lt', 'no_poster', 'talk_only'];
const TREE_LABEL = {
  all: 'LT・ポスターとも含める',
  no_lt: 'LTを含めない（トーク・ポスター）',
  no_poster: 'ポスターを含めない（トーク・LT）',
  talk_only: 'トークのみ',
};
const YAML_PATH = path.resolve(process.cwd(), 'src/data/yn-questions.yaml');
const TREES_MARKER = '# ---- ここから下は scripts/yn-sheet-to-yaml.mjs が生成 ----';

// ---- 入力の読み込み ----

/** RFC 4180 の CSV（区切り文字を指定すれば TSV も）を2次元配列にする */
function parseDelimited(text, sep) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === sep) {
      row.push(cell);
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

function readRows(file) {
  const text = fs.readFileSync(file, 'utf8').replace(/^﻿/, '');
  if (file.endsWith('.json')) {
    const data = JSON.parse(text);
    return Array.isArray(data) ? data : data.values;
  }
  return parseDelimited(text, file.endsWith('.tsv') ? '\t' : ',');
}

// ---- 木の組み立て ----

const norm = (s) => String(s ?? '').trim();
const answerOf = (s) => {
  const v = norm(s).toLowerCase();
  if (v === 'yes') return 'yes';
  if (v === 'no') return 'no';
  return null;
};

function buildTree(rows, sheetLabel) {
  const errors = [];
  const [header, ...body] = rows;
  const col = (name) => header.findIndex((h) => norm(h) === name);
  const qCols = [];
  for (let n = 1; ; n++) {
    const q = col(`${n}問目`);
    const a = col(`${n}問目の回答`);
    if (q < 0 || a < 0) break;
    qCols.push([q, a]);
  }
  const uuidCol = col('UUID');
  const titleCol = col('トーク名');
  const typeCol = col('タイプ');
  if (qCols.length === 0 || uuidCol < 0) {
    return { errors: [`${sheetLabel}: 見出し（1問目 / 1問目の回答 / UUID）が見つかりません`] };
  }

  /** key → { text, yes, no }。yes / no は次の質問のキー or { result, title, type } */
  const nodes = new Map();
  const results = new Set();

  body.forEach((r, idx) => {
    const line = idx + 2; // シート上の行番号
    const uuid = norm(r[uuidCol]).toLowerCase();
    if (!uuid && r.every((c) => !norm(c))) return; // 空行
    const where = `${sheetLabel} ${line}行目`;
    if (!/^[0-9a-f-]{36}$/.test(uuid)) {
      errors.push(`${where}: UUID「${norm(r[uuidCol])}」が正しくありません`);
      return;
    }
    if (results.has(uuid)) errors.push(`${where}: UUID ${uuid} が別の行にもあります（結果は1か所だけにしてください）`);
    results.add(uuid);

    const steps = [];
    for (const [n, [qc, ac]] of qCols.entries()) {
      const text = norm(r[qc]);
      const ans = answerOf(r[ac]);
      if (!text && !norm(r[ac])) break;
      if (!text || !ans) {
        errors.push(`${where}: ${n + 1}問目の質問か回答が空、または回答が Yes / No 以外です`);
        return;
      }
      steps.push({ text, ans });
    }
    if (steps.length === 0) {
      errors.push(`${where}: 質問が1つもありません`);
      return;
    }

    let key = 'q';
    steps.forEach((s, i) => {
      const node = nodes.get(key) ?? { text: s.text, yes: undefined, no: undefined, firstLine: line };
      if (node.text !== s.text) {
        errors.push(
          `${where}: ${i + 1}問目が「${s.text}」ですが、同じ回答の並びの ${node.firstLine}行目では「${node.text}」です`,
        );
      }
      nodes.set(key, node);
      const nextKey = key + (s.ans === 'yes' ? 'Y' : 'N');
      const isLast = i === steps.length - 1;
      const current = node[s.ans];
      if (isLast) {
        if (current !== undefined) {
          errors.push(
            typeof current === 'string'
              ? `${where}: ${i + 1}問目で ${s.ans === 'yes' ? 'Yes' : 'No'} を選ぶと、別の行では次の質問に進みますが、この行では結果になっています`
              : `${where}: ${i + 1}問目の ${s.ans === 'yes' ? 'Yes' : 'No'} の結果が、別の行（${current.title}）と重なっています`,
          );
        } else {
          node[s.ans] = {
            result: uuid,
            title: titleCol >= 0 ? norm(r[titleCol]) : '',
            type: typeCol >= 0 ? norm(r[typeCol]) : '',
          };
        }
      } else if (current !== undefined && typeof current !== 'string') {
        errors.push(
          `${where}: ${i + 1}問目で ${s.ans === 'yes' ? 'Yes' : 'No'} を選ぶと、別の行（${current.title}）では結果になっていますが、この行では次の質問に進みます`,
        );
      } else {
        node[s.ans] = nextKey;
      }
      key = nextKey;
    });
  });

  for (const [key, node] of nodes) {
    for (const ans of ['yes', 'no']) {
      if (node[ans] === undefined) {
        errors.push(
          `${sheetLabel}: 「${node.text}」（${node.firstLine}行目ほか）で ${ans === 'yes' ? 'Yes' : 'No'} を選んだときの行き先がありません`,
        );
      }
    }
  }
  return { nodes, results, errors };
}

// ---- YAML の出力 ----

const q = (s) => JSON.stringify(s); // YAML でも有効なダブルクォート文字列

function treeYaml(treeKey, nodes, source) {
  const lines = [`  # ${TREE_LABEL[treeKey]}（元のシート: ${source}）`, `  ${treeKey}:`, '    start: q', '    questions:'];
  // 1問目から順に（Yes を先に）深さ優先で並べると、yaml を上から読んだときに分岐を追いやすい
  const order = [];
  const visit = (key) => {
    const node = nodes.get(key);
    if (!node || order.includes(key)) return;
    order.push(key);
    for (const ans of ['yes', 'no']) if (typeof node[ans] === 'string') visit(node[ans]);
  };
  visit('q');
  for (const key of order) {
    const node = nodes.get(key);
    lines.push(`      ${key}:`, `        text: ${q(node.text)}`);
    for (const ans of ['yes', 'no']) {
      const next = node[ans];
      if (typeof next === 'string') lines.push(`        ${ans}: ${next}`);
      else {
        const note = [next.type && `[${next.type}]`, next.title].filter(Boolean).join(' ');
        lines.push(`        ${ans}: { result: ${next.result} }${note ? `   # ${note.replace(/\s+/g, ' ')}` : ''}`);
      }
    }
  }
  return lines.join('\n');
}

// ---- main ----

const args = process.argv.slice(2);
const inputs = {};
for (let i = 0; i < args.length; i += 2) {
  const key = args[i].replace(/^--/, '');
  if (!TREE_ORDER.includes(key) || !args[i + 1]) {
    console.error(`使い方: node scripts/yn-sheet-to-yaml.mjs ${TREE_ORDER.map((k) => `--${k} <file>`).join(' ')}`);
    process.exit(2);
  }
  inputs[key] = args[i + 1];
}
const missing = TREE_ORDER.filter((k) => !inputs[k]);
if (missing.length > 0) {
  console.error(`4本すべてのシートが必要です（足りない: ${missing.map((k) => `--${k}`).join(' ')}）`);
  process.exit(2);
}

const allErrors = [];
const blocks = [];
for (const key of TREE_ORDER) {
  const label = path.basename(inputs[key]);
  const { nodes, results, errors } = buildTree(readRows(inputs[key]), label);
  allErrors.push(...errors);
  if (nodes) {
    blocks.push(treeYaml(key, nodes, label.replace(/\.(csv|tsv|json)$/, '')));
    console.log(`${key.padEnd(10)} ← ${label}: 質問${nodes.size}問、結果${results.size}件`);
  }
}
if (allErrors.length > 0) {
  console.error(`\nスプレッドシートに誤りがあるため、yaml は書き換えませんでした:\n  - ${allErrors.join('\n  - ')}`);
  process.exit(1);
}

const yaml = fs.readFileSync(YAML_PATH, 'utf8');
const at = yaml.indexOf(TREES_MARKER);
if (at < 0) {
  console.error(`${YAML_PATH} に目印の行が見つかりません:\n${TREES_MARKER}`);
  process.exit(1);
}
const generated = `${TREES_MARKER}\n# 手で直さず、スプレッドシートを直してからこのスクリプトを実行してください。\ntrees:\n${blocks.join('\n\n')}\n`;
fs.writeFileSync(YAML_PATH, yaml.slice(0, at) + generated);
console.log(`\n${path.relative(process.cwd(), YAML_PATH)} の trees を書き換えました。npm run build で検査されます。`);
