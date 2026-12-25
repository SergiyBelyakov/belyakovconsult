"""Прибирання старих відео з репозиторію (рішення власника 25.12.2026): відео, старші за місяць, не засмічують сховище сайту.

Відео потрібні лише для публікації: сторінки сайту на них не посилаються. Файл .mp4 у site/assets/ видаляється, якщо
  • усі дописи, які його беруть (publish.video_file, разом із Shorts), заплановані більше ніж DAYS днів тому, і жоден
    із них не чекає публікації в майбутньому;
  • файл не бере жоден допис, а востаннє його змінювали в git більше ніж DAYS днів тому.
Обкладинки (.jpg) лишаються. Прибрані файли записуються в state/pruned-videos.json: make_motion і make_promo їх не
перезбирають, validate.py не вважає їх відсутність помилкою. Файли лишаються в історії git (повернути: git checkout <коміт> -- <шлях>).

Запуск: python scripts/prune_videos.py            показати, що буде видалено
        python scripts/prune_videos.py --apply    видалити й записати state/pruned-videos.json
"""
from __future__ import annotations

import json
import subprocess
import sys
from datetime import datetime, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import PRUNED_VIDEOS, ROOT, load_config, load_posts, now, social_asset_dir  # noqa: E402

DAYS = 30


def git_mtime(path: Path, tzinfo) -> datetime | None:
    out = subprocess.run(["git", "log", "-1", "--format=%ct", "--", str(path)], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    return datetime.fromtimestamp(int(out), tzinfo) if out else None


def main(argv) -> int:
    import publish
    apply = "--apply" in argv
    cfg = load_config()
    t = now(cfg)
    cutoff = t - timedelta(days=DAYS)
    published = {}
    pub_path = ROOT / "state" / "published.json"
    if pub_path.exists():
        published = json.loads(pub_path.read_text(encoding="utf-8"))

    refs: dict[str, list] = {}
    for p in load_posts(cfg):
        found = publish.video_file(p, cfg)
        if found:
            f = (social_asset_dir(cfg, p.slug, found[0]) / found[1]).resolve().relative_to(ROOT).as_posix()
            refs.setdefault(f, []).append(p)

    site = ROOT / cfg["site"]["output_dir"] / "assets"
    doomed, kept, size = [], 0, 0
    for f in sorted(site.rglob("*.mp4")):
        rel = f.resolve().relative_to(ROOT).as_posix()
        posts = refs.get(rel)
        if posts:
            waiting = any(p.key not in published and p.publish_at > t for p in posts)
            if waiting or max(p.publish_at for p in posts) > cutoff:
                kept += 1
                continue
            why = f"останній допис {max(p.publish_at for p in posts):%Y-%m-%d}"
        else:
            m = git_mtime(f, t.tzinfo)
            if m is None or m > cutoff:     # ще не в git або свіже: не чіпаємо
                kept += 1
                continue
            why = f"без дописів, у git з {m:%Y-%m-%d}"
        doomed.append((rel, why))
        size += f.stat().st_size

    print(f"Відео до видалення: {len(doomed)} ({size / 2**20:.0f} МБ), лишається {kept}. Межа: {cutoff:%Y-%m-%d %H:%M}.")
    for rel, why in doomed:
        print(f"  {rel}  ({why})")
    if not apply or not doomed:
        return 0
    state = json.loads(PRUNED_VIDEOS.read_text(encoding="utf-8")) if PRUNED_VIDEOS.exists() else {}
    files = state.setdefault("files", {})
    for rel, why in doomed:
        (ROOT / rel).unlink()
        files[rel] = f"{t:%Y-%m-%d}: {why}"
    state["note"] = "Відео, прибрані scripts/prune_videos.py (старші за місяць). Повернути файл: git log -- <шлях>, потім git checkout <коміт>^ -- <шлях>."
    PRUNED_VIDEOS.write_text(json.dumps(state, ensure_ascii=False, indent=1, sort_keys=True) + "\n", encoding="utf-8")
    print(f"Видалено {len(doomed)} файлів, записано {PRUNED_VIDEOS.relative_to(ROOT)}.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
