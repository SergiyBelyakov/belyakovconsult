"""Спільні функції конвеєра: конфіг, статті, дописи, посилання, час."""
from __future__ import annotations

import json
import os
import re
from dataclasses import dataclass, field, replace
from datetime import date, datetime, timedelta
from pathlib import Path
from urllib.parse import urlencode
from zoneinfo import ZoneInfo

import yaml

ROOT = Path(__file__).resolve().parent.parent
CONTENT = ROOT / "content" / "articles"
NOTES = ROOT / "content" / "notes"      # короткі дописи без статті: content/notes/<РРРР-ММ-ДД>/<канал>-<мова>-<слот>.md
STATE_FILE = ROOT / "state" / "published.json"

CHANNELS = ("linkedin", "linkedinpage", "threads", "telegram", "instagram", "youtube")
NEXT_MARK = "<!-- next -->"  # розділювач частин треду в Threads


def load_config() -> dict:
    with open(ROOT / "config.yml", encoding="utf-8") as f:
        return yaml.safe_load(f)


def tz(cfg: dict) -> ZoneInfo:
    return ZoneInfo(cfg.get("timezone", "Europe/Kyiv"))


def now(cfg: dict) -> datetime:
    override = os.environ.get("PIPELINE_NOW")  # для тестів: "2026-10-27 10:05"
    if override:
        return datetime.strptime(override, "%Y-%m-%d %H:%M").replace(tzinfo=tz(cfg))
    return datetime.now(tz(cfg))


def split_front_matter(text: str, path: Path) -> tuple[dict, str]:
    if not text.startswith("---"):
        raise ValueError(f"{path}: файл має починатися з блоку --- ... ---")
    parts = text.split("\n---", 1)
    if len(parts) != 2:
        raise ValueError(f"{path}: не закритий блок --- ... ---")
    meta = yaml.safe_load(parts[0][3:]) or {}
    body = parts[1].lstrip("-").lstrip("\n")
    return meta, body.strip() + "\n"


@dataclass
class Article:
    slug: str
    lang: str
    path: Path
    title: str
    description: str
    date: date
    body: str
    services: list = field(default_factory=list)
    tags: list = field(default_factory=list)
    draft: bool = False
    carousel: list = field(default_factory=list)
    updated: date | None = None
    # Додаткові відео для дописів 2, 3…: [{title, text, carousel}], episodes[0] іде до допису 2
    episodes: list = field(default_factory=list)
    kicker: str | None = None    # рубрика на обкладинці замість insights_title (для нотаток)
    style: dict | None = None    # вигляд відео/обкладинки: look, cover, icon, music, bg (див. make_motion.assign_styles)
    promo: dict | None = None    # зміст промо-роликів (Instagram EN, LinkedIn): hook, points, tag, cta

    @property
    def words(self) -> int:
        # розмітка вбудованих SVG-схем (стилі, координати) не читається, тож у час читання не входить
        text = re.sub(r"<svg\b.*?</svg>|<[^>]+>", " ", self.body, flags=re.S)
        return len(re.findall(r"\w+", text))

    @property
    def read_minutes(self) -> int:
        return max(1, round(self.words / 200))


@dataclass
class Post:
    slug: str
    channel: str
    lang: str
    path: Path
    publish_at: datetime
    body: str
    link: bool = True
    images: list = field(default_factory=list)
    media: str | None = None     # motion | carousel | none (за замовчуванням із config.yml)
    n: int = 1                   # номер допису в тижні теми: 1 — основне відео статті, 2+ — episodes статті
    auto_time: bool = False      # publish_at обчислено з cadence у config.yml
    kind: str = "article"        # article — допис до статті; note — коротка нотатка з content/notes
    cards: list = field(default_factory=list)   # нотатка Instagram: [обкладинка {title, text}, слайди {title, text, visual}]
    services: list = field(default_factory=list)
    video_n: int | None = None   # взяти відео допису N цієї статті (напр. 1: основне відео чи тригер)
    promo: dict | None = None    # окремий допис із власним промо-відео (hook, tag, points, cta, icon, wave)
    video: str | None = None     # готове відео допису: «<мова>/<файл>» в assets/insights/<slug>/ (обкладинка поруч: <файл>-cover.jpg)
    max_late: float | None = None  # власна межа запізнення в годинах (святкові дописи), інакше max_late_hours з config.yml
    publish_lang: bool = False   # publish_lang: true у дописі: вийти цією мовою, навіть якщо її немає в channels.<канал>.languages

    @property
    def key(self) -> str:
        return f"{self.slug}/{self.channel}-{self.lang}" + (f"-{self.n}" if self.n > 1 else "")

    def parts(self) -> list[str]:
        return [p.strip() for p in self.body.split(NEXT_MARK) if p.strip()]


def _as_date(v, path) -> date:
    if isinstance(v, datetime):
        return v.date()
    if isinstance(v, date):
        return v
    try:
        return datetime.strptime(str(v), "%Y-%m-%d").date()
    except ValueError as e:
        raise ValueError(f"{path}: дата має бути у форматі РРРР-ММ-ДД, отримано {v!r}") from e


def load_articles(cfg: dict, include_drafts: bool = False) -> list[Article]:
    out = []
    for f in sorted(CONTENT.glob("*/*.md")):
        lang = f.stem
        if lang not in cfg["languages"]:
            continue
        meta, body = split_front_matter(f.read_text(encoding="utf-8"), f)
        a = Article(
            slug=f.parent.name,
            lang=lang,
            path=f,
            title=str(meta.get("title", "")).strip(),
            description=str(meta.get("description", "")).strip(),
            date=_as_date(meta.get("date"), f),
            body=body,
            services=list(meta.get("services") or []),
            tags=list(meta.get("tags") or []),
            draft=bool(meta.get("draft", False)),
            carousel=list(meta.get("carousel") or []),
            updated=_as_date(meta["updated"], f) if meta.get("updated") else None,
            episodes=list(meta.get("episodes") or []),
            promo=meta.get("promo"),
        )
        if a.draft and not include_drafts:
            continue
        out.append(a)
    return out


def is_live(a: Article, cfg: dict) -> bool:
    """Стаття видима на сайті: не чернетка і дата публікації настала."""
    return not a.draft and a.date <= now(cfg).date()


POST_NAME = re.compile(r"^(?P<channel>[a-z]+)-(?P<lang>[a-z]{2})(?:-(?P<n>\d+))?$")
WEEKDAYS = {"mon": 0, "tue": 1, "wed": 2, "thu": 3, "fri": 4, "sat": 5, "sun": 6}


def _article_date(slug: str, lang: str) -> date | None:
    for name in (lang, "uk"):
        f = CONTENT / slug / f"{name}.md"
        if f.exists():
            meta, _ = split_front_matter(f.read_text(encoding="utf-8"), f)
            if meta.get("date"):
                return _as_date(meta["date"], f)
    return None


DAY_NAMES = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]


def cadence_phase(cfg: dict, d: date) -> dict:
    """Етап ритму для статті з датою d: перший етап, у якого until >= d (або без until)."""
    cad = cfg.get("cadence") or {}
    for ph in cad.get("phases") or []:
        if not ph.get("until") or d <= _as_date(ph["until"], "config.yml"):
            return {**cad, **ph}
    return cad


def scheduled_at(cfg: dict, slug: str, channel: str, lang: str, n: int) -> datetime | None:
    """Час допису за ритмом із config.yml (cadence): дата статті + post_days[n], час каналу й мови."""
    d = _article_date(slug, lang)
    if not d:
        return None
    cad = cadence_phase(cfg, d)
    days = (cad.get("post_days") or {}).get(n)
    hhmm = ((cad.get("times") or {}).get(channel) or {}).get(lang)
    if days is None or not hhmm:
        return None
    day = d + timedelta(days=int(days))
    hhmm = (((cad.get("times_by_weekday") or {}).get(channel) or {}).get(DAY_NAMES[day.weekday()]) or {}).get(lang) or hhmm
    h, m = (int(x) for x in str(hhmm).split(":"))
    return datetime(day.year, day.month, day.day, h, m)


def load_posts(cfg: dict) -> list[Post]:
    out = []
    for f in sorted(CONTENT.glob("*/posts/*.md")):
        meta, body = split_front_matter(f.read_text(encoding="utf-8"), f)
        m = POST_NAME.match(f.stem)
        if not m and not (meta.get("channel") and meta.get("lang")):
            raise ValueError(f"{f}: назва має бути <канал>-<мова>.md або <канал>-<мова>-<номер>.md")
        channel = meta.get("channel") or m["channel"]
        lang = meta.get("lang") or m["lang"]
        n = int(meta.get("n") or (m and m["n"]) or 1)
        slug = f.parent.parent.name
        raw = meta.get("publish_at")
        auto = raw is None
        if auto:
            dt = scheduled_at(cfg, slug, channel, lang, n)
            if dt is None:
                raise ValueError(f"{f}: немає publish_at, і ритм cadence у config.yml не дає часу для {channel}-{lang}, допис {n}")
        elif isinstance(raw, datetime):
            dt = raw
        else:
            try:
                dt = datetime.strptime(str(raw), "%Y-%m-%d %H:%M")
            except ValueError as e:
                raise ValueError(f"{f}: publish_at має бути «РРРР-ММ-ДД ГГ:ХХ», отримано {raw!r}") from e
        dt = dt.replace(tzinfo=tz(cfg)) if dt.tzinfo is None else dt
        out.append(Post(
            slug=slug,
            channel=channel,
            lang=lang,
            path=f,
            publish_at=dt,
            body=body.strip(),
            link=bool(meta.get("link", True)),
            images=list(meta.get("images") or []),
            media=meta.get("media"),
            n=n,
            auto_time=auto,
            video_n=int(meta["video_n"]) if meta.get("video_n") else None,
            promo=meta.get("promo"),
            video=meta.get("video"),
            max_late=float(meta["max_late_hours"]) if meta.get("max_late_hours") is not None else None,
            publish_lang=bool(meta.get("publish_lang", False)),
        ))
    out += youtube_posts(cfg, out)
    out += load_notes(cfg)
    apply_channel_rules(cfg, out)
    return out


def youtube_posts(cfg: dict, posts: list) -> list:
    """YouTube Shorts без окремих файлів: кожен Reels-допис Instagram (відео, не карусель) стає й Shorts.

    Мова та сама, текст той самий (заголовком стає перший рядок). Час: для дописів із ритму — cadence.times.youtube,
    для дописів із явним publish_at — той самий час + channels.youtube.offset_minutes. Дописи, запланові раніше за
    channels.youtube.start, не дублюються (щоб не вивантажувати весь архів). Свій файл posts/youtube-<мова>[-N].md
    має пріоритет."""
    yc = (cfg.get("channels") or {}).get("youtube") or {}
    if not yc.get("enabled"):
        return []
    start = yc.get("start")
    start = datetime.strptime(str(start), "%Y-%m-%d %H:%M").replace(tzinfo=tz(cfg)) if start else None
    langs = set(yc.get("languages") or ["uk", "en"])
    backfill = yc.get("backfill_at")
    backfill = datetime.strptime(str(backfill), "%Y-%m-%d %H:%M").replace(tzinfo=tz(cfg)) if backfill else None
    own = {(p.slug, p.lang, p.n) for p in posts if p.channel == "youtube"}
    off = timedelta(minutes=int(yc.get("offset_minutes", 30)))
    state = load_state() if backfill else {}
    out, queue = [], []
    for p in posts:
        if p.channel != "instagram" or p.lang not in langs or p.images or (p.slug, p.lang, p.n) in own \
                or p.slug in (yc.get("skip_slugs") or []):
            continue
        if (p.media or "motion") != "motion":
            continue
        if p.auto_time:
            dt = scheduled_at(cfg, p.slug, "youtube", p.lang, p.n)
            dt = dt.replace(tzinfo=tz(cfg)) if dt else p.publish_at + off
        else:
            dt = p.publish_at + off
        yt = replace(p, channel="youtube", publish_at=dt)
        done = (state.get(yt.key) or {}).get("status") == "published"
        if start and p.publish_at < start:
            # архів: ролики, що вже вийшли в Instagram, ідуть у Shorts чергою з кроком backfill_every_hours
            if backfill and (state.get(p.key) or {}).get("status") == "published":
                queue.append(yt)
            continue
        if backfill and dt < backfill and not done:   # прострочені через ключ теж стають у чергу
            queue.append(yt)
            continue
        out.append(yt)
    step = timedelta(hours=float(yc.get("backfill_every_hours", 3)))
    # Уже вивантажені ролики черги місць не займають: крок рахується лише між тими, що чекають (з 11.11.2026,
    # щоб зміна backfill_every_hours не переставляла давно опубліковане й не відкладала решту на тижні).
    k = 0
    for p in sorted(queue, key=lambda q: (q.publish_at, q.lang)):
        if (state.get(p.key) or {}).get("status") == "published":
            continue
        out.append(replace(p, publish_at=backfill + k * step, auto_time=False, max_late=48.0))
        k += 1
    return out


def apply_channel_rules(cfg: dict, posts: list) -> None:
    """Правила каналу (cadence.channel_rules): лише будні, ліміт на день, мінімальний проміжок.

    Прохід 1: допис будня, що збігся з іншим (ближче за gap), зсувається в додатковий слот свого дня.
    Прохід 2: допис вихідних іде в найближчий будній день, де ще є місце (основний час, якщо день порожній,
    інакше додатковий слот). Дописи з явним publish_at не рухаються ніколи."""
    rules = (cfg.get("cadence") or {}).get("channel_rules") or {}
    for ch, r in rules.items():
        gap = timedelta(minutes=int(r.get("gap_minutes", 90)))
        maxn = int(r.get("max_per_day", 2))
        weekdays_only = bool(r.get("weekdays_only"))
        for lang in sorted({p.lang for p in posts if p.channel == ch}):
            group = [p for p in posts if p.channel == ch and p.lang == lang]
            alts = [datetime.strptime(str(x), "%H:%M").time() for x in (r.get("alt_times") or {}).get(lang, [])]
            placed = [p.publish_at for p in group if not p.auto_time]

            def free(dt):
                return all(abs(dt - x) >= gap for x in placed if x.date() == dt.date())

            def count(d):
                return sum(1 for x in placed if x.date() == d)

            auto = sorted((p for p in group if p.auto_time), key=lambda p: p.publish_at)
            weekend = [p for p in auto if weekdays_only and p.publish_at.weekday() >= 5]
            for p in auto:                                  # прохід 1: будні
                if p in weekend:
                    continue
                dt = p.publish_at
                if not free(dt):
                    for tm in alts:
                        nd = datetime.combine(dt.date(), tm, tzinfo=dt.tzinfo)
                        if free(nd):
                            dt = nd
                            break
                p.publish_at = dt
                placed.append(dt)
            for p in weekend:                               # прохід 2: вихідні → найближчий будній з місцем
                dt = p.publish_at
                d = dt.date()
                for _ in range(21):
                    d += timedelta(days=1)
                    if d.weekday() >= 5 or count(d) >= maxn:
                        continue
                    cands = ([dt.time()] + alts) if count(d) == 0 else (alts + [dt.time()])
                    hit = next((datetime.combine(d, tm, tzinfo=dt.tzinfo) for tm in cands
                                if free(datetime.combine(d, tm, tzinfo=dt.tzinfo))), None)
                    if hit:
                        p.publish_at = hit
                        placed.append(hit)
                        break


def note_time(cfg: dict, day: date, channel: str, lang: str, slot: int) -> datetime | None:
    notes = cfg.get("notes") or {}
    slots = (((notes.get("times_by_weekday") or {}).get(channel) or {}).get(DAY_NAMES[day.weekday()]) or {}).get(lang) \
        or ((notes.get("times") or {}).get(channel) or {}).get(lang) or []
    if not 1 <= slot <= len(slots):
        return None
    h, m = (int(x) for x in str(slots[slot - 1]).split(":"))
    return datetime(day.year, day.month, day.day, h, m)


def load_notes(cfg: dict) -> list[Post]:
    """Короткі нотатки: Threads (текст) і Instagram (карусель карток). Час: дата папки + слот із notes.times."""
    out = []
    for f in sorted(NOTES.glob("*/*.md")):
        meta, body = split_front_matter(f.read_text(encoding="utf-8"), f)
        m = POST_NAME.match(f.stem)
        if not m:
            raise ValueError(f"{f}: назва нотатки має бути <канал>-<мова>-<слот>.md, наприклад threads-uk-1.md")
        day = _as_date(f.parent.name, f)
        channel, lang, slot = m["channel"], m["lang"], int(m["n"] or 1)
        days = ((cfg.get("notes") or {}).get("days") or {}).get(channel)
        if days and DAY_NAMES[day.weekday()] not in days and not meta.get("publish_at"):
            continue                                   # notes.days: канал публікує нотатки лише в ці дні
        raw = meta.get("publish_at")
        if raw:
            dt = raw if isinstance(raw, datetime) else datetime.strptime(str(raw), "%Y-%m-%d %H:%M")
        else:
            dt = note_time(cfg, day, channel, lang, slot)
            if dt is None:
                raise ValueError(f"{f}: немає publish_at, і notes.times у config.yml не має слота {slot} для {channel}-{lang}")
        dt = dt.replace(tzinfo=tz(cfg)) if dt.tzinfo is None else dt
        out.append(Post(
            slug=f"note-{f.parent.name}", channel=channel, lang=lang, path=f, publish_at=dt, body=body.strip(),
            link=False, images=list(meta.get("images") or []),
            media=meta.get("media") or ("carousel" if channel == "instagram" else "none"),
            n=slot, kind="note", cards=list(meta.get("cards") or []), services=list(meta.get("services") or []),
        ))
    return out


def note_asset_dir(cfg: dict, post: Post) -> Path:
    return ROOT / cfg["site"]["output_dir"] / "assets" / "notes" / post.slug / post.path.stem


def note_asset_url(cfg: dict, post: Post, name: str) -> str:
    return f"{cfg['site']['base_url'].rstrip('/')}/assets/notes/{post.slug}/{post.path.stem}/{name}"


def channel_of(key: str) -> str:
    """Канал із ключа журналу «<slug>/<канал>-<мова>[-N]»."""
    m = POST_NAME.match(key.split("/", 1)[1])
    return m["channel"] if m else key.split("/", 1)[1].split("-")[0]


def article_path(cfg: dict, lang: str, slug: str | None = None) -> str:
    prefix = cfg["languages"][lang]["prefix"]
    base = prefix + cfg["site"]["insights_path"]
    return base + (f"{slug}/" if slug else "")


def article_url(cfg: dict, lang: str, slug: str | None = None, channel: str | None = None) -> str:
    url = cfg["site"]["base_url"].rstrip("/") + article_path(cfg, lang, slug)
    if channel and cfg.get("utm", {}).get("enabled"):
        q = {"utm_source": channel, "utm_medium": cfg["utm"].get("medium", "social"),
             "utm_campaign": slug or "insights"}
        url += "?" + urlencode(q)
    return url


def service_link(cfg: dict, key: str, lang: str) -> tuple[str, str] | None:
    s = cfg["services"].get(key)
    if not s:
        return None
    href = cfg["languages"][lang]["prefix"] + s["path"]
    return s.get(lang) or s["en"], href


def page_url(cfg: dict, lang: str, path: str, channel: str | None = None, campaign: str | None = None) -> str:
    """Сторінка сайту мовою допису з UTM-міткою каналу (для {{<ключ>}} з post_links у config.yml)."""
    url = cfg["site"]["base_url"].rstrip("/") + cfg["languages"][lang]["prefix"] + path
    if channel and cfg.get("utm", {}).get("enabled"):
        url += "?" + urlencode({"utm_source": channel, "utm_medium": cfg["utm"].get("medium", "social"),
                                "utm_campaign": campaign or "site"})
    return url


def post_link_keys(cfg: dict) -> list[str]:
    return list((cfg.get("post_links") or {}).keys())


def render_post_text(post: Post, cfg: dict, part: str | None = None) -> str:
    text = part if part is not None else post.body
    text = text.replace("{{link}}", article_url(cfg, post.lang, post.slug, post.channel))
    for key, path in (cfg.get("post_links") or {}).items():
        token = "{{" + key + "}}"
        if token in text:
            text = text.replace(token, page_url(cfg, post.lang, path, post.channel, post.slug))
    return text


def signature(cfg: dict, channel: str, lang: str) -> str:
    sig = (cfg.get("signatures") or {}).get(channel) or {}
    if isinstance(sig, str):
        return sig
    return sig.get(lang) or sig.get("uk") or ""


def _is_hashtags(par: str) -> bool:
    words = par.split()
    return bool(words) and all(w.startswith("#") for w in words)


def post_parts(post: Post, cfg: dict) -> list[str]:
    """Готові частини допису: {{link}} підставлено, підпис з посиланнями на інші канали додано.

    Підпис стає перед рядком хештегів, якщо він є. У Threads підпис іде в останню частину,
    а якщо там не вміщається, окремою частиною.
    """
    parts = [render_post_text(post, cfg, p) for p in post.parts()]
    sig = signature(cfg, post.channel, post.lang)
    if not sig or not parts:
        return parts
    last = parts[-1]
    pars = last.split("\n\n")
    if _is_hashtags(pars[-1]):
        new_last = "\n\n".join(pars[:-1] + [sig, pars[-1]])
    else:
        new_last = last + "\n\n" + sig
    limit = cfg["channels"].get(post.channel, {}).get("max_chars", 10_000)
    if post.channel == "threads" and len(new_last) > limit:
        return parts + [sig]
    return parts[:-1] + [new_last]


def media_kind(post: Post, cfg: dict) -> str:
    return post.media or cfg["channels"].get(post.channel, {}).get("media", "none")


def load_state() -> dict:
    if STATE_FILE.exists():
        return json.loads(STATE_FILE.read_text(encoding="utf-8") or "{}")
    return {}


def save_state(state: dict) -> None:
    STATE_FILE.write_text(json.dumps(state, ensure_ascii=False, indent=2, sort_keys=True) + "\n", encoding="utf-8")


def _lang_sub(lang: str | None) -> str:
    return "" if not lang or lang == "uk" else f"/{lang}"


PRUNED_VIDEOS = ROOT / "state" / "pruned-videos.json"   # 25.12.2026: відео, прибрані scripts/prune_videos.py (старші за місяць)


def is_pruned(path) -> bool:
    """Відео прибрано як старе: конвеєр не перезбирає його і не вважає відсутність файлу помилкою."""
    if not PRUNED_VIDEOS.exists():
        return False
    try:
        rel = Path(path).resolve().relative_to(ROOT).as_posix()
    except ValueError:
        return False
    return rel in (json.loads(PRUNED_VIDEOS.read_text(encoding="utf-8")).get("files") or {})


def social_asset_dir(cfg: dict, slug: str, lang: str | None = None) -> Path:
    """Візуали статті: українська версія в assets/insights/<slug>/, інші мови в підпапці <slug>/<lang>/."""
    return ROOT / cfg["site"]["output_dir"] / "assets" / "insights" / (slug + _lang_sub(lang))


def social_asset_url(cfg: dict, slug: str, name: str, lang: str | None = None) -> str:
    return f"{cfg['site']['base_url'].rstrip('/')}/assets/insights/{slug}{_lang_sub(lang)}/{name}"


def episode_sub(n: int) -> str:
    """Підпапка відео допису N: основне відео лежить у папці статті, відео дописів 2+ у e2/, e3/…"""
    return "" if n <= 1 else f"e{n}/"


def fmt_dt(d: datetime) -> str:
    return d.strftime("%Y-%m-%d %H:%M")


def within(d: datetime, start: datetime, days: int) -> bool:
    return start <= d < start + timedelta(days=days)
