"""Перевіряє статті й дописи перед затвердженням (запускається на кожен запит на зміни).

Помилки (блокують Merge): немає обов’язкових полів, текст довший за ліміт мережі,
допис посилається на статтю, якої немає, невідомий канал чи напрям.
Попередження: слабкі title/description, допис раніше за статтю, немає каруселі для Instagram.

Запуск: python scripts/validate.py
"""
from __future__ import annotations

import os
import re
import sys
from collections import Counter
from datetime import datetime, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import WEEKDAYS, cadence_phase, CHANNELS, load_articles, load_config, load_posts, media_kind, post_link_keys, post_parts, tz  # noqa: E402
import brand  # noqa: E402


def main() -> int:
    cfg = load_config()
    errors, warns = [], []
    try:
        articles = load_articles(cfg, include_drafts=True)
        posts = load_posts(cfg)
    except Exception as e:
        print(f"ПОМИЛКА: {e}")
        return 1

    idx = {(a.slug, a.lang): a for a in articles}
    import publish  # noqa: E402  перевірка: поле video допису веде на наявний файл (інакше вийде допис без відео)
    for p in posts:
        if p.video and not publish.video_file(p, cfg):
            from common import is_pruned, social_asset_dir as _sad  # noqa: E402
            _lang, _, _rel = str(p.video).partition("/")
            if is_pruned(_sad(cfg, p.slug, _lang) / _rel):      # старе відео прибрано свідомо (prune_videos.py)
                continue
            errors.append(f"{p.key}: відео «{p.video}» не знайдено (uk: site/assets/insights/<slug>/<файл>, en: .../<slug>/en/<файл>)")
    import json
    import first_frame  # noqa: E402  правило «хук на кадрі 0»: відео не починається з порожнього екрану
    from common import now, social_asset_dir  # noqa: E402
    pub_path = Path(__file__).resolve().parents[1] / "state" / "published.json"
    published = json.loads(pub_path.read_text()) if pub_path.exists() else {}
    for p in posts:
        if p.key in published or p.publish_at <= now(cfg):
            continue
        found = publish.video_file(p, cfg) if (p.video or media_kind(p, cfg) == "motion") else None
        if found and first_frame.is_blank(social_asset_dir(cfg, p.slug, found[0]) / found[1]):
            errors.append(f"{p.key}: відео {found[0]}/{found[1]} починається з порожнього кадру. Перший кадр має бути хуком")
    errors += [f"бренд: {x}" for x in brand.check()]
    for a in articles:
        where = f"{a.slug}/{a.lang}.md"
        if not a.title:
            errors.append(f"{where}: немає title")
        elif len(a.title) > 75:
            warns.append(f"{where}: title {len(a.title)} симв. — пошуковик обріже після ~60–70")
        if not a.description:
            errors.append(f"{where}: немає description")
        elif not 70 <= len(a.description) <= 170:
            warns.append(f"{where}: description {len(a.description)} симв., краще 120–160")
        for s in a.services:
            if s not in cfg["services"]:
                errors.append(f"{where}: невідомий напрям «{s}» (див. services у config.yml)")
        if not a.services:
            warns.append(f"{where}: не вказано services — стаття не веде на сторінку послуги")
        if any(ch in a.body + a.title + a.description for ch in "\u2013\u2014"):
            warns.append(f"{where}: є тире «—» або «–». На сайті прийнято без них — замініть на двокрапку, кому чи крапку")
        wds = cadence_phase(cfg, a.date).get("article_weekdays") or []
        if wds and a.carousel and a.date.weekday() not in [WEEKDAYS[x] for x in wds]:
            warns.append(f"{where}: стаття виходить {a.date:%a}, а за ритмом cadence дні статей {', '.join(wds)}")
        if a.words < 300 and not a.draft:
            warns.append(f"{where}: лише {a.words} слів (менше 300) — для пошуку краще 800+")

    site_langs = cfg.get("site_languages") or []
    for slug in sorted({a.slug for a in articles if not a.draft}):
        missing = [l for l in site_langs if (slug, l) not in idx]
        if missing:
            errors.append(f"{slug}: на сайті бракує мов {', '.join(missing)} (потрібні {', '.join(site_langs)})")

    # Словник термінів (content/glossary/terms.yml): повнота записів і покриття тегів опублікованих статей
    import glossary  # noqa: E402
    terms = glossary.load_terms()
    errors += glossary.problems(terms, cfg.get("services"))
    linker = glossary.Linker(cfg, terms, "uk")
    today = datetime.now(tz(cfg)).date()
    uncovered = sorted({t for a in articles if a.lang == "uk" and not a.draft and a.date <= today for t in a.tags
                        if not any(rx.search(t) for _, _, rx, _, _ in linker.rows)})
    if uncovered:
        warns.append(f"словник: теги статей без терміна ({len(uncovered)}): {', '.join(uncovered)}. "
                     "Якщо це термін, додайте його в content/glossary/terms.yml (uk, en, pt)")

    for k, n in Counter(p.key for p in posts).items():
        if n > 1:
            errors.append(f"{k}: дубль допису")

    # Межі на тиждень (cadence.weekly_limits, з 11.01.2027): більше дописів, ніж у графіку, це попередження, а не помилка,
    # бо один слот на тиждень можна віддати новині дня.
    wl = (cfg.get("cadence") or {}).get("weekly_limits") or {}
    if wl.get("from"):
        start = datetime.strptime(str(wl["from"]), "%Y-%m-%d").date()
        weeks = Counter((p.publish_at.date() - timedelta(days=p.publish_at.weekday()), p.channel) for p in posts
                        if p.publish_at.date() >= start and (p.publish_lang or p.lang in (cfg["channels"].get(p.channel, {}).get("languages") or [p.lang])))
        for (wk, ch), n in sorted(weeks.items()):
            if ch in wl and ch != "from" and n > int(wl[ch]):
                warns.append(f"тиждень {wk}: у {ch} {n} дописів, у графіку не більше {wl[ch]} (plans/cadence-2027.yml)")

    for p in posts:
        where = str(p.path.relative_to(p.path.parents[3 if p.kind == "article" else 2]))
        if p.channel not in CHANNELS:
            errors.append(f"{where}: невідомий канал «{p.channel}»")
            continue
        a = idx.get((p.slug, p.lang))
        if p.link and not a:
            errors.append(f"{where}: немає статті {p.slug}/{p.lang}.md, на яку веде допис")
        if a and p.publish_at.date() < a.date:
            warns.append(f"{where}: допис ({p.publish_at:%Y-%m-%d}) раніше за статтю ({a.date}) — він чекатиме на неї")
        extra = ["{{" + k + "}}" for k in post_link_keys(cfg)]
        if p.link and "{{link}}" not in p.body and not any(x in p.body for x in extra):
            warns.append(f"{where}: у тексті немає {{{{link}}}} — посилання на статтю не буде")
        if any(ch in p.body for ch in "\u2013\u2014"):
            warns.append(f"{where}: є тире «—» або «–»; за профілем голосу їх не використовуємо (список: «•» або 1., 2.)")
        langs = cfg["channels"][p.channel].get("languages")
        yt_src = p.channel == "instagram" and p.lang in ((cfg["channels"].get("youtube") or {}).get("languages") or [])
        if langs and p.lang not in langs and not yt_src and not p.publish_lang:   # UA-файли Instagram лишаються джерелом для YouTube Shorts
            errors.append(f"{where}: канал {p.channel} публікує лише {', '.join(langs)}, допис мовою {p.lang} не вийде")
        limit = cfg["channels"][p.channel]["max_chars"]
        parts = post_parts(p, cfg)
        left = sorted({x for x in re.findall(r"\{\{[^}]*\}\}", "\n".join(parts))})
        if left:
            errors.append(f"{where}: невідомі підстановки {', '.join(left)} (є {{{{link}}}} і ключі post_links у config.yml)")
        if p.channel == "threads":
            for i, x in enumerate(parts, 1):
                if len(x) > limit:
                    errors.append(f"{where}: частина {i} — {len(x)} симв., ліміт Threads {limit}")
        else:
            total = len("\n\n".join(parts))
            if total > limit:
                errors.append(f"{where}: {total} симв., ліміт {p.channel} {limit}")
            if len(parts) > 1:
                warns.append(f"{where}: розділювач частин має сенс лише для Threads, тут частини буде склеєно")
        has_motion = (p.kind == "article" and bool((idx.get((p.slug, "uk")) or a) and (idx.get((p.slug, "uk")) or a).carousel)) or bool(getattr(p, "video", None))
        visible = len(re.sub(r"\[([^\]]+)\]\([^)\s]+\)", r"\1", "\n\n".join(parts)))   # як рахує Telegram: без адрес посилань (14.12.2026)
        if p.channel == "telegram" and media_kind(p, cfg) == "motion" and has_motion and visible > 1000 and p.publish_at > datetime.now(tz(cfg)):
            warns.append(f"{where}: текст довший за підпис до відео (~1000 симв.), відео піде окремим повідомленням-відповіддю")
        if p.kind == "note":
            if p.channel not in ("threads", "instagram"):
                errors.append(f"{where}: нотатки (content/notes) лише для threads та instagram")
            if p.channel == "instagram" and len(p.cards) < 2 and not p.images:
                errors.append(f"{where}: нотатці Instagram потрібні cards: обкладинка і хоча б один слайд")
        if p.n > 1 and p.kind == "article":
            src = a if a and len(a.episodes) >= p.n - 1 else idx.get((p.slug, "uk"))
            if not (src and len(src.episodes) >= p.n - 1):
                warns.append(f"{where}: допис {p.n}, але в статті немає episodes[{p.n - 2}]: піде основне відео статті")
        if p.channel == "instagram" and p.kind == "article":
            base = idx.get((p.slug, "uk")) or a
            if not (base and base.carousel):
                warns.append(f"{where}: у статті немає carousel — для Instagram не буде карток")

    lines = ["## Перевірка контенту", ""]
    lines += [f"- ❌ {e}" for e in errors] or ["- ✅ Помилок немає"]
    lines += [f"- ⚠️ {w}" for w in warns]
    lines += ["", "## Розклад", "", "| Коли | Канал | Матеріал |", "| --- | --- | --- |"]
    for p in sorted(posts, key=lambda p: p.publish_at):
        lines.append(f"| {p.publish_at:%Y-%m-%d %H:%M} | {p.channel}-{p.lang} | {p.slug} · допис {p.n} |")
    report = "\n".join(lines)
    print(report)
    summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary:
        with open(summary, "a", encoding="utf-8") as f:
            f.write(report + "\n")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
