#!/usr/bin/env python3
"""
診断結果のOGP画像（src/pages/images/yn-questions/[uuid].png.ts）で使う日本語フォントをサブセット化する。
ビルド環境（Netlify / Docker の bookworm-slim）には日本語フォントが無いため、フォントをリポジトリに同梱している。
普段は実行不要。フォントを差し替えたいときだけ使う。

  pip install fonttools
  curl -L -o NotoSansJP-Bold.otf https://github.com/notofonts/noto-cjk/raw/main/Sans/SubsetOTF/JP/NotoSansJP-Bold.otf
  python3 scripts/subset-ogp-font.py NotoSansJP-Bold.otf src/assets/fonts/NotoSansJP-Bold.subset.otf

  # 見出し・タイトル用（ロゴと同じ M PLUS Rounded 1c の Black）。収録していない漢字は Noto Sans JP で表示される
  curl -L -o MPLUSRounded1c-Black.ttf https://github.com/google/fonts/raw/main/ofl/mplusrounded1c/MPLUSRounded1c-Black.ttf
  python3 scripts/subset-ogp-font.py MPLUSRounded1c-Black.ttf src/assets/fonts/MPLUSRounded1c-Black.subset.ttf

収録文字: ASCII・Latin-1・記号類・かな・全角英数・JIS X 0213（第1〜第4水準漢字）・EXTRA_CHARS
"""
import subprocess
import sys

# JIS X 0213 に無いが、トークのタイトルやスピーカー名に使われている文字。必要になったらここに足す
#   𠮷（つちよし）: 「𠮷田さんの『𠮷』は、なぜ4トークンなのか」
EXTRA_CHARS = "\U00020BB7"


def jis_chars() -> set[str]:
    chars: set[str] = set()
    for hi in range(0xA1, 0xFF):
        for lo in range(0xA1, 0xFF):
            for prefix in (b"", b"\x8f"):
                try:
                    chars.update(bytes(prefix + bytes([hi, lo])).decode("euc_jis_2004"))
                except UnicodeDecodeError:
                    pass
    return chars


def main() -> None:
    src, dst = sys.argv[1], sys.argv[2]
    chars = jis_chars()
    ranges = [
        (0x20, 0x7E), (0xA0, 0xFF),        # ASCII / Latin-1
        (0x2000, 0x206F),                  # 一般句読点（— … ‘ ’ “ ” など）
        (0x2190, 0x21FF), (0x2200, 0x22FF), (0x2460, 0x24FF), (0x25A0, 0x26FF),
        (0x3000, 0x30FF),                  # CJK記号・かな
        (0xFF00, 0xFFEF),                  # 全角英数・半角カナ
    ]
    for a, b in ranges:
        chars.update(chr(c) for c in range(a, b + 1))
    chars.update(EXTRA_CHARS)
    text = "".join(sorted(chars))
    subprocess.run(
        ["pyftsubset", src, f"--text={text}", f"--output-file={dst}", "--layout-features=*", "--no-hinting",
         # 著作権とライセンス（SIL OFL）の表記をフォントの中に残す
         "--name-IDs=*", "--name-languages=*"],
        check=True,
    )


if __name__ == "__main__":
    main()
