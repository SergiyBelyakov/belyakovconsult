"""Публікація в окремі канали. Кожна функція повертає {"id": ..., "url": ...} або кидає помилку."""
from __future__ import annotations

import html
import os
import re
import time
from pathlib import Path

import requests

TIMEOUT = 30


class ChannelError(RuntimeError):
    pass


def _check(r: requests.Response, what: str) -> dict:
    if r.status_code >= 300:
        raise ChannelError(f"{what}: HTTP {r.status_code} {r.text[:400]}")
    try:
        return r.json() if r.content else {}
    except ValueError:
        return {}


# ---------------------------------------------------------------- Telegram

def md_to_telegram_html(text: str) -> str:
    """Мінімальний Markdown → HTML для Telegram: **жирний**, _курсив_, [текст](url), `код`."""
    t = html.escape(text, quote=False)
    t = re.sub(r"\[([^\]]+)\]\((https?://[^)\s]+)\)", r'<a href="\2">\1</a>', t)
    t = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", t, flags=re.S)
    t = re.sub(r"(?<![\w/])_(?!_)(.+?)(?<!_)_(?![\w/])", r"<i>\1</i>", t)
    t = re.sub(r"`([^`]+)`", r"<code>\1</code>", t)
    return t


def telegram_send(chat_id: str, text: str, token: str | None = None, preview: bool = True) -> dict:
    token = token or os.environ["TELEGRAM_BOT_TOKEN"]
    r = requests.post(f"https://api.telegram.org/bot{token}/sendMessage", timeout=TIMEOUT, json={
        "chat_id": chat_id, "text": md_to_telegram_html(text), "parse_mode": "HTML",
        "link_preview_options": {"is_disabled": not preview},
    })
    data = _check(r, "Telegram")
    msg = data.get("result", {})
    url = None
    chat = msg.get("chat", {})
    if chat.get("username"):
        url = f"https://t.me/{chat['username']}/{msg.get('message_id')}"
    return {"id": msg.get("message_id"), "url": url}


def telegram_send_photos(chat_id: str, paths: list[Path], caption: str | None = None) -> None:
    token = os.environ["TELEGRAM_BOT_TOKEN"]
    for i in range(0, len(paths), 10):  # Telegram приймає до 10 фото в альбомі
        chunk = paths[i:i + 10]
        media, files = [], {}
        for j, p in enumerate(chunk):
            key = f"f{j}"
            files[key] = (p.name, p.read_bytes(), "image/png")
            item = {"type": "photo", "media": f"attach://{key}"}
            if j == 0 and i == 0 and caption:
                item["caption"] = caption[:1000]
            media.append(item)
        import json
        r = requests.post(f"https://api.telegram.org/bot{token}/sendMediaGroup", timeout=60,
                          data={"chat_id": chat_id, "media": json.dumps(media)}, files=files)
        _check(r, "Telegram (фото)")


def telegram_video(chat_id: str, video_url: str, caption: str | None = None, reply_to: int | None = None,
                   local_path: Path | None = None) -> dict:
    """Відео за посиланням із сайту; якщо Telegram не може його забрати (файл понад 20 МБ, кеш сайту ще старий),
    завантажуємо файл напряму з репозиторію (до 50 МБ)."""
    token = os.environ["TELEGRAM_BOT_TOKEN"]
    payload = {"chat_id": chat_id, "video": video_url, "supports_streaming": True,
               "width": 1080, "height": 1920}
    if caption:
        payload.update(caption=md_to_telegram_html(caption), parse_mode="HTML")
    if reply_to:
        payload["reply_parameters"] = {"message_id": reply_to}
    try:
        data = _check(requests.post(f"https://api.telegram.org/bot{token}/sendVideo", json=payload, timeout=120), "Telegram (відео)")
    except ChannelError as e:
        if not (local_path and Path(local_path).exists() and "HTTP URL content" in str(e)):
            raise
        import json
        form = {k: (json.dumps(v) if isinstance(v, dict) else str(v).lower() if isinstance(v, bool) else str(v))
                for k, v in payload.items() if k != "video"}
        with open(local_path, "rb") as fh:
            r = requests.post(f"https://api.telegram.org/bot{token}/sendVideo", data=form, timeout=300,
                              files={"video": (Path(local_path).name, fh, "video/mp4")})
        data = _check(r, "Telegram (відео, файлом)")
    msg = data.get("result", {})
    chat = msg.get("chat", {})
    url = f"https://t.me/{chat['username']}/{msg.get('message_id')}" if chat.get("username") else None
    return {"id": msg.get("message_id"), "url": url}


TG_CAPTION_LIMIT = 1024


def tg_visible_len(text: str) -> int:
    """Довжина підпису так, як її рахує Telegram: видимий текст після розбору розмітки, у UTF-16 (14.12.2026).
    Раніше порівнювалась довжина HTML разом з адресами посилань, і майже всі дописи з відео йшли двома повідомленнями (TG3)."""
    visible = html.unescape(re.sub(r"<[^>]+>", "", md_to_telegram_html(text)))
    return len(visible.encode("utf-16-le")) // 2


def publish_telegram(parts: list[str], video_url: str | None = None, local_path: Path | None = None) -> dict:
    chat = os.environ["TELEGRAM_CHANNEL_ID"]
    text = "\n\n".join(parts)
    if not video_url:
        return telegram_send(chat, text)
    if tg_visible_len(text) <= TG_CAPTION_LIMIT:
        return telegram_video(chat, video_url, caption=text, local_path=local_path)
    # Текст довший за підпис до відео: спершу текст, відео відповіддю на нього
    first = telegram_send(chat, text, preview=False)
    vid = telegram_video(chat, video_url, reply_to=first["id"], local_path=local_path)
    return {**first, "extra_ids": [vid.get("id")]}      # відео окремим повідомленням: id потрібен для заміни


# ---------------------------------------------------------------- Threads

THREADS_API = "https://graph.threads.net/v1.0"


def _threads_wait(container_id: str, token: str, limit: int = 300) -> None:
    deadline = time.time() + limit
    while time.time() < deadline:
        r = requests.get(f"{THREADS_API}/{container_id}", timeout=TIMEOUT,
                         params={"fields": "status,error_message", "access_token": token})
        data = _check(r, "Threads (статус)")
        status = data.get("status")
        if status in (None, "FINISHED"):
            return
        if status in ("ERROR", "EXPIRED"):
            raise ChannelError(f"Threads: контейнер {status}: {data.get('error_message')}")
        time.sleep(3)
    raise ChannelError("Threads: контейнер не готовий за 60 секунд")


def publish_threads(parts: list[str], video_url: str | None = None) -> dict:
    token = os.environ["THREADS_TOKEN"]
    first_id = first_url = None
    reply_to = None
    for i, text in enumerate(parts):
        params = {"media_type": "TEXT", "text": text, "access_token": token}
        if i == 0 and video_url:
            params.update(media_type="VIDEO", video_url=video_url)
        if reply_to:
            params["reply_to_id"] = reply_to
        c = _check(requests.post(f"{THREADS_API}/me/threads", params=params, timeout=TIMEOUT), "Threads (контейнер)")
        _threads_wait(c["id"], token)
        p = _check(requests.post(f"{THREADS_API}/me/threads_publish", timeout=TIMEOUT,
                                 params={"creation_id": c["id"], "access_token": token}), "Threads (публікація)")
        reply_to = p["id"]
        if first_id is None:
            first_id = p["id"]
            info = requests.get(f"{THREADS_API}/{first_id}", timeout=TIMEOUT,
                                params={"fields": "permalink", "access_token": token})
            first_url = (info.json() if info.ok else {}).get("permalink")
    return {"id": first_id, "url": first_url}


def threads_refresh(token: str) -> dict:
    r = requests.get("https://graph.threads.net/refresh_access_token", timeout=TIMEOUT,
                     params={"grant_type": "th_refresh_token", "access_token": token})
    return _check(r, "Threads (оновлення токена)")


# ---------------------------------------------------------------- LinkedIn

_LITTLE = re.compile(r"([\\|{}@\[\]()<>#*_~])")


def linkedin_commentary(text: str) -> str:
    """Екранує текст для поля commentary (формат «little text») і робить #хештеги клікабельними."""
    t = _LITTLE.sub(r"\\\1", text)
    return re.sub(r"\\#(\w+)", lambda m: "{hashtag|\\#|" + m.group(1) + "}", t)


def linkedin_author(token: str, version: str) -> str:
    urn = os.environ.get("LINKEDIN_PERSON_URN")
    if urn:
        return urn
    r = requests.get("https://api.linkedin.com/v2/userinfo", timeout=TIMEOUT, headers={"Authorization": f"Bearer {token}"})
    sub = _check(r, "LinkedIn (профіль)").get("sub")
    if not sub:
        raise ChannelError("LinkedIn: не вдалося визначити автора. Додайте секрет LINKEDIN_PERSON_URN.")
    return f"urn:li:person:{sub}"


def linkedin_headers(token: str, version: str) -> dict:
    return {"Authorization": f"Bearer {token}", "LinkedIn-Version": version,
            "X-Restli-Protocol-Version": "2.0.0", "Content-Type": "application/json"}


def linkedin_page_auth() -> tuple[str, str]:
    """(токен, автор) для сторінки компанії: секрети LINKEDIN_PAGE_TOKEN і LINKEDIN_ORG_ID."""
    token = (os.environ.get("LINKEDIN_PAGE_TOKEN") or os.environ["LINKEDIN_TOKEN"]).strip().strip('"').strip("'")
    if token.lower().startswith("bearer "):          # іноді ключ копіюють разом зі словом Bearer
        token = token[7:].strip()
    org = "".join(ch for ch in os.environ["LINKEDIN_ORG_ID"] if ch.isdigit())   # лише цифри номера сторінки
    return token, f"urn:li:organization:{org}"


def linkedin_upload_video(token: str, version: str, owner: str, video: Path, thumb: Path | None = None) -> str:
    """Завантажує відео в LinkedIn (Videos API): ініціалізація → частини → обкладинка → завершення → обробка."""
    h = linkedin_headers(token, version)
    size = video.stat().st_size
    init = _check(requests.post("https://api.linkedin.com/rest/videos?action=initializeUpload", headers=h, timeout=TIMEOUT,
                                json={"initializeUploadRequest": {"owner": owner, "fileSizeBytes": size,
                                                                  "uploadCaptions": False, "uploadThumbnail": bool(thumb)}}),
                  "LinkedIn (відео: ініціалізація)")["value"]
    urn = init["video"]
    etags = []
    with open(video, "rb") as f:
        for ins in init["uploadInstructions"]:
            f.seek(ins["firstByte"])
            chunk = f.read(ins["lastByte"] - ins["firstByte"] + 1)
            r = requests.put(ins["uploadUrl"], data=chunk, timeout=120, headers={"Content-Type": "application/octet-stream"})
            if r.status_code >= 300:
                raise ChannelError(f"LinkedIn (відео: частина): HTTP {r.status_code} {r.text[:200]}")
            etags.append(r.headers.get("etag") or r.headers.get("ETag"))
    if thumb and init.get("thumbnailUploadUrl"):
        r = requests.put(init["thumbnailUploadUrl"], data=thumb.read_bytes(), timeout=60,
                         headers={"media-type-family": "STILLIMAGE", "Content-Type": "application/octet-stream"})
        if r.status_code >= 300:      # без обкладинки допис усе одно вийде, LinkedIn візьме кадр сам
            print(f"LinkedIn: обкладинку не прийнято (HTTP {r.status_code}), допис вийде без неї")
    _check(requests.post("https://api.linkedin.com/rest/videos?action=finalizeUpload", headers=h, timeout=TIMEOUT,
                         json={"finalizeUploadRequest": {"video": urn, "uploadToken": init.get("uploadToken", ""),
                                                         "uploadedPartIds": etags}}),
           "LinkedIn (відео: завершення)")
    deadline = time.time() + 600
    from urllib.parse import quote
    while time.time() < deadline:                  # чекаємо, поки LinkedIn обробить відео
        r = requests.get(f"https://api.linkedin.com/rest/videos/{quote(urn, safe='')}", headers=h, timeout=TIMEOUT)
        status = (r.json() if r.ok else {}).get("status")
        if status == "AVAILABLE":
            return urn
        if status == "PROCESSING_FAILED":
            raise ChannelError("LinkedIn: відео не пройшло обробку")
        time.sleep(10)
    raise ChannelError("LinkedIn: відео не оброблено за 10 хв")


def publish_linkedin(parts: list[str], version: str, as_page: bool = False,
                     video: Path | None = None, thumb: Path | None = None, title: str | None = None) -> dict:
    """as_page=True публікує від імені сторінки компанії (Community Management API, дозвіл w_organization_social).
    З video допис виходить із нативним відео (і обкладинкою thumb)."""
    if as_page:
        token, author = linkedin_page_auth()
    else:
        token = os.environ["LINKEDIN_TOKEN"]
        author = linkedin_author(token, version)
    headers = linkedin_headers(token, version)
    body = {
        "author": author,
        "commentary": linkedin_commentary("\n\n".join(parts)),
        "visibility": "PUBLIC",
        "distribution": {"feedDistribution": "MAIN_FEED", "targetEntities": [], "thirdPartyDistributionChannels": []},
        "lifecycleState": "PUBLISHED",
        "isReshareDisabledByAuthor": False,
    }
    if video and video.exists():
        urn = linkedin_upload_video(token, version, author, video, thumb if thumb and thumb.exists() else None)
        body["content"] = {"media": {"id": urn, **({"title": title[:200]} if title else {})}}
    r = requests.post("https://api.linkedin.com/rest/posts", json=body, headers=headers, timeout=TIMEOUT)
    _check(r, "LinkedIn")
    post_id = r.headers.get("x-restli-id") or r.headers.get("X-RestLi-Id")
    url = f"https://www.linkedin.com/feed/update/{post_id}/" if post_id else None
    return {"id": post_id, "url": url}


def delete_linkedin(post_id: str, version: str) -> None:
    from urllib.parse import quote
    token, _ = linkedin_page_auth()
    h = linkedin_headers(token, version)
    h["X-RestLi-Method"] = "DELETE"
    r = requests.delete(f"https://api.linkedin.com/rest/posts/{quote(post_id, safe='')}", headers=h, timeout=TIMEOUT)
    if r.status_code not in (200, 204, 404):
        raise ChannelError(f"LinkedIn (видалення): HTTP {r.status_code} {r.text[:200]}")


def linkedin_check(version: str) -> str:
    """Перевірка без публікації: чи може ключ завантажувати медіа від імені сторінки (ініціалізація без файлу)."""
    token, author = linkedin_page_auth()
    r = requests.post("https://api.linkedin.com/rest/videos?action=initializeUpload", headers=linkedin_headers(token, version),
                      timeout=TIMEOUT, json={"initializeUploadRequest": {"owner": author, "fileSizeBytes": 1024,
                                                                          "uploadCaptions": False, "uploadThumbnail": False}})
    _check(r, "LinkedIn (перевірка ключа)")
    return author


# ---------------------------------------------------------------- Instagram (API with Instagram Login)

IG_API = "https://graph.instagram.com"


def _ig_wait(container_id: str, token: str, version: str, limit: int = 300) -> None:
    deadline = time.time() + limit
    while time.time() < deadline:
        r = requests.get(f"{IG_API}/{version}/{container_id}", timeout=TIMEOUT,
                         params={"fields": "status_code,status", "access_token": token})
        data = _check(r, "Instagram (статус)")
        code = data.get("status_code")
        if code in (None, "FINISHED"):
            return
        if code in ("ERROR", "EXPIRED"):
            raise ChannelError(f"Instagram: контейнер {code}: {data.get('status')}")
        time.sleep(10)
    raise ChannelError(f"Instagram: контейнер не готовий за {limit // 60} хв")


def publish_instagram(caption: str, image_urls: list[str], version: str) -> dict:
    """Одне фото або карусель (2–20 JPEG за публічними адресами)."""
    if not image_urls:
        raise ChannelError("Instagram: немає зображень для публікації")
    token = os.environ["INSTAGRAM_TOKEN"]
    base = f"{IG_API}/{version}"
    me = _check(requests.get(f"{base}/me", timeout=TIMEOUT,
                             params={"fields": "user_id,username", "access_token": token}), "Instagram (профіль)")
    ig_id = os.environ.get("INSTAGRAM_USER_ID") or me.get("user_id") or me.get("id")
    for u in image_urls:
        h = requests.head(u, timeout=TIMEOUT, allow_redirects=True)
        if h.status_code >= 300:
            raise ChannelError(f"Instagram: зображення ще недоступне на сайті ({h.status_code}): {u}")
    if len(image_urls) == 1:
        c = _check(requests.post(f"{base}/{ig_id}/media", timeout=TIMEOUT, data={
            "image_url": image_urls[0], "caption": caption, "access_token": token}), "Instagram (контейнер)")
        creation = c["id"]
    else:
        children = []
        for u in image_urls[:20]:
            c = _check(requests.post(f"{base}/{ig_id}/media", timeout=TIMEOUT, data={
                "image_url": u, "is_carousel_item": "true", "access_token": token}), "Instagram (слайд)")
            children.append(c["id"])
        for cid in children:
            _ig_wait(cid, token, version)
        c = _check(requests.post(f"{base}/{ig_id}/media", timeout=TIMEOUT, data={
            "media_type": "CAROUSEL", "children": ",".join(children), "caption": caption,
            "access_token": token}), "Instagram (карусель)")
        creation = c["id"]
    _ig_wait(creation, token, version)
    p = _check(requests.post(f"{base}/{ig_id}/media_publish", timeout=TIMEOUT,
                             data={"creation_id": creation, "access_token": token}), "Instagram (публікація)")
    media_id = p.get("id")
    info = requests.get(f"{base}/{media_id}", timeout=TIMEOUT, params={"fields": "permalink", "access_token": token})
    return {"id": media_id, "url": (info.json() if info.ok else {}).get("permalink")}


def publish_instagram_reel(caption: str, video_url: str, version: str, cover_url: str | None = None) -> dict:
    token = os.environ["INSTAGRAM_TOKEN"]
    base = f"{IG_API}/{version}"
    me = _check(requests.get(f"{base}/me", timeout=TIMEOUT,
                             params={"fields": "user_id,username", "access_token": token}), "Instagram (профіль)")
    ig_id = os.environ.get("INSTAGRAM_USER_ID") or me.get("user_id") or me.get("id")
    h = requests.head(video_url, timeout=TIMEOUT, allow_redirects=True)
    if h.status_code >= 300:
        raise ChannelError(f"Instagram: відео ще недоступне на сайті ({h.status_code}): {video_url}")
    data = {"media_type": "REELS", "video_url": video_url, "caption": caption, "share_to_feed": "true",
            "access_token": token}
    if cover_url:
        data["cover_url"] = cover_url          # окрема обкладинка під сітку профілю
    else:
        data["thumb_offset"] = "2500"
    c = _check(requests.post(f"{base}/{ig_id}/media", timeout=TIMEOUT, data=data), "Instagram (Reels)")
    _ig_wait(c["id"], token, version, limit=900)
    p = _check(requests.post(f"{base}/{ig_id}/media_publish", timeout=TIMEOUT,
                             data={"creation_id": c["id"], "access_token": token}), "Instagram (публікація)")
    media_id = p.get("id")
    info = requests.get(f"{base}/{media_id}", timeout=TIMEOUT, params={"fields": "permalink", "access_token": token})
    return {"id": media_id, "url": (info.json() if info.ok else {}).get("permalink")}


def instagram_refresh(token: str) -> dict:
    r = requests.get(f"{IG_API}/refresh_access_token", timeout=TIMEOUT,
                     params={"grant_type": "ig_refresh_token", "access_token": token})
    return _check(r, "Instagram (оновлення токена)")


# ---------------------------------------------------------------- YouTube (Shorts)

def youtube_token() -> str:
    """Короткий ключ доступу з постійного refresh-токена (OAuth-клієнт Google, дозвіл youtube.upload)."""
    r = requests.post("https://oauth2.googleapis.com/token", timeout=TIMEOUT, data={
        "client_id": os.environ["YOUTUBE_CLIENT_ID"], "client_secret": os.environ["YOUTUBE_CLIENT_SECRET"],
        "refresh_token": os.environ["YOUTUBE_REFRESH_TOKEN"], "grant_type": "refresh_token"})
    return _check(r, "YouTube (ключ)")["access_token"]


def youtube_title(text: str) -> str:
    """Заголовок Shorts: перше речення допису, до 100 знаків разом із #Shorts, без хештегів і розмітки."""
    first = re.sub(r"[*_`]", "", text.strip().split("\n", 1)[0]).strip()
    m = re.match(r"(.+?[.!?])(\s|$)", first)
    t = (m.group(1) if m else first).strip()
    if len(t) > 90:
        t = t[:89].rsplit(" ", 1)[0].rstrip(",;:") + "…"
    return f"{t} #Shorts"


def youtube_tags(text: str) -> list[str]:
    tags = list(dict.fromkeys(re.findall(r"#(\w+)", text)))
    return [t for t in tags if t.lower() != "shorts"][:15]


def publish_youtube(parts: list[str], video: Path, lang: str) -> dict:
    """Вивантаження Shorts (вертикальне відео до 3 хв YouTube визначає як Shorts сам)."""
    token = youtube_token()
    text = "\n\n".join(parts)
    desc = re.sub(r"\*\*(.+?)\*\*", r"\1", text)
    desc = re.sub(r"\[([^\]]+)\]\((https?://[^)\s]+)\)", r"\1: \2", desc)[:4900]
    meta = {
        "snippet": {"title": youtube_title(text), "description": desc, "tags": youtube_tags(text),
                    "categoryId": "28", "defaultLanguage": lang, "defaultAudioLanguage": lang},
        "status": {"privacyStatus": "public", "selfDeclaredMadeForKids": False, "embeddable": True,
                   "containsSyntheticMedia": False},
    }
    size = video.stat().st_size
    r = requests.post("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
                      timeout=TIMEOUT, json=meta, headers={
                          "Authorization": f"Bearer {token}", "X-Upload-Content-Type": "video/mp4",
                          "X-Upload-Content-Length": str(size)})
    _check(r, "YouTube (початок вивантаження)")
    loc = r.headers.get("Location")
    if not loc:
        raise ChannelError("YouTube: немає адреси для вивантаження")
    r = requests.put(loc, data=video.read_bytes(), timeout=300,
                     headers={"Authorization": f"Bearer {token}", "Content-Type": "video/mp4"})
    data = _check(r, "YouTube (вивантаження)")
    vid = data.get("id")
    status = (data.get("status") or {}).get("privacyStatus")
    return {"id": vid, "url": f"https://youtube.com/shorts/{vid}" if vid else None, "privacy": status}


def youtube_check() -> str:
    """Перевірка ключа: отримати токен і назву каналу (нічого не публікує)."""
    token = youtube_token()
    r = requests.get("https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true", timeout=TIMEOUT,
                     headers={"Authorization": f"Bearer {token}"})
    if r.status_code == 403 and ("accessNotConfigured" in r.text or "has not been used" in r.text or "SERVICE_DISABLED" in r.text):
        return ("❌ YouTube: ключ дійсний, але в проєкті Google Cloud не ввімкнено YouTube Data API v3. "
                "APIs & Services → Library → YouTube Data API v3 → Enable, потім зачекайте 2–5 хвилин.")
    if r.status_code == 403:
        return ("✅ Ключ YouTube дійсний (дозвіл на вивантаження є). Назву каналу не видно, бо дозволу на читання "
                "(youtube.readonly) ключ не має, і це нормально.")
    items = _check(r, "YouTube (канал)").get("items") or []
    if not items:
        return "⚠️ Ключ дійсний, але в цього Google-акаунта немає YouTube-каналу."
    return f"✅ YouTube: ключ дійсний, канал «{items[0]['snippet']['title']}»."
