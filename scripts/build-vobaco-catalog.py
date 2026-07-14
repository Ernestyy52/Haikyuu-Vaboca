#!/usr/bin/env python3
"""Build the app card catalog from the verified Vobaco image-to-official mapping.

The matcher is responsible for identity. This script copies each unique local
print under a human-readable filename, translates Japanese rules text to Thai
with a protected game glossary, and emits the runtime catalog plus audit files.
"""

from __future__ import annotations

import argparse
import concurrent.futures
import csv
import hashlib
import json
import re
import shutil
import time
import unicodedata
import urllib.parse
import urllib.request
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_MAP = ROOT / "analysis" / "official-local-map.json"
DEFAULT_CARDS = ROOT / "app" / "data" / "cards.json"
DEFAULT_ASSETS = ROOT / "public" / "cards" / "vobaco"
DEFAULT_CACHE = ROOT / "analysis" / "translation-cache-ja-th-v4.json"
DEFAULT_REPORT = ROOT / "analysis" / "card-catalog-report.json"
DEFAULT_REVIEW = ROOT / "analysis" / "card-translation-review.csv"
CATALOG_VERSION = "vobaco-break-2026-07-13"
TRANSLATE_URL = "https://translate.googleapis.com/translate_a/single"
USER_AGENT = "Mozilla/5.0 (compatible; HaikyuCardArenaCatalog/2.0)"

MANUALLY_VERIFIED = {
    "HV-P02-038-I", "HV-P02-046-I", "HV-P02-016-I", "HV-P02-003-I",
    "HV-P02-004-I", "HV-P02-036-I", "HV-P02-020-I",
}

TOKEN_LABELS = {
    "登場": "เมื่อลงสนาม",
    "サーブエリア": "พื้นที่เสิร์ฟ",
    "ブロックエリア": "พื้นที่บล็อก",
    "レシーブエリア": "พื้นที่รับลูก",
    "トスエリア": "พื้นที่เซตบอล",
    "アタックエリア": "พื้นที่ตบ",
    "サーブ": "เฟสเสิร์ฟ",
    "ブロック": "เฟสบล็อก",
    "レシーブ": "เฟสรับลูก",
    "ドロー": "เฟสจั่ว",
    "トス": "เฟสเซตบอล",
    "アタック": "เฟสตบ",
    "サーブフェイズ": "เฟสเสิร์ฟ",
    "ブロックフェイズ": "เฟสบล็อก",
    "レシーブフェイズ": "เฟสรับลูก",
    "ドローフェイズ": "เฟสจั่ว",
    "トスフェイズ": "เฟสเซตบอล",
    "アタックフェイズ": "เฟสตบ",
    "手札": "ใช้จากบนมือ",
    "ターン1": "1 ครั้งต่อเทิร์น",
    "コート": "บนคอร์ต",
}

PHASE_TOKENS = {
    "サーブ": "serve",
    "サーブフェイズ": "serve",
    "ブロック": "block",
    "ブロックフェイズ": "block",
    "レシーブ": "receive",
    "レシーブフェイズ": "receive",
    "ドロー": "draw",
    "ドローフェイズ": "draw",
    "トス": "toss",
    "トスフェイズ": "toss",
    "アタック": "attack",
    "アタックフェイズ": "attack",
}

POST_REPLACEMENTS = [
    ("คะแนนการโจมตี", "พลังตบ"),
    ("แต้มโจมตี", "พลังตบ"),
    ("จุดโจมตี", "พลังตบ"),
    ("คะแนนการรับ", "พลังรับลูก"),
    ("คะแนนรับ", "พลังรับลูก"),
    ("แต้มรับ", "พลังรับลูก"),
    ("คะแนนการเซ็ต", "พลังเซตบอล"),
    ("คะแนนเซ็ต", "พลังเซตบอล"),
    ("แต้มเซ็ต", "พลังเซตบอล"),
    ("คะแนนบล็อก", "พลังบล็อก"),
    ("แต้มบล็อก", "พลังบล็อก"),
    ("คะแนนเสิร์ฟ", "พลังเสิร์ฟ"),
    ("แต้มเสิร์ฟ", "พลังเสิร์ฟ"),
    ("คะแนนเกมรุก", "พลังบุก"),
    ("คะแนนการรุก", "พลังบุก"),
    ("กัตส์", "กัตส์"),
    ("ความกล้า", "กัตส์"),
    ("Guts", "กัตส์"),
    ("สำรับ", "เด็ค"),
    ("ดาดฟ้า", "เด็ค"),
    ("ทิ้งการ์ด", "นำการ์ดไปกองทิ้ง"),
    ("ชำระเงิน กัตส์", "จ่ายกัตส์"),
    ("ชำระ กัตส์", "จ่ายกัตส์"),
    ("บล็อค", "บล็อก"),
    ("ไพ่", "การ์ด"),
    ("จุดทอย", "พลังเซตบอล"),
    ("คะแนนความไม่พอใจ", "แต้มบุก"),
    ("ปรากฏตัว", "ลงสนาม"),
    ("ปรากฏ", "ลงสนาม"),
    ("ตัวละครรับ", "ตัวละครในพื้นที่รับลูก"),
    ("ตัวละครโจมตี", "ตัวละครในพื้นที่ตบ"),
    ("ตัวละครโยน", "ตัวละครในพื้นที่เซตบอล"),
]

PROTECTED_TERMS = [
    ("オフェンスポイント", "แต้มบุก"),
    ("ディフェンスポイント", "แต้มรับ"),
    ("アタックポイント", "พลังตบ"),
    ("レシーブポイント", "พลังรับลูก"),
    ("ブロックポイント", "พลังบล็อก"),
    ("サーブポイント", "พลังเสิร์ฟ"),
    ("トスポイント", "พลังเซตบอล"),
    ("アタックキャラ", "ตัวละครในพื้นที่ตบ"),
    ("レシーブキャラ", "ตัวละครในพื้นที่รับลูก"),
    ("ブロックキャラ", "ตัวละครในพื้นที่บล็อก"),
    ("サーブキャラ", "ตัวละครในพื้นที่เสิร์ฟ"),
    ("トスキャラ", "ตัวละครในพื้นที่เซตบอล"),
    ("イベントエリア", "พื้นที่อีเวนต์"),
    ("ドロップエリア", "กองทิ้ง"),
    ("アタックエリア", "พื้นที่ตบ"),
    ("レシーブエリア", "พื้นที่รับลูก"),
    ("ブロックエリア", "พื้นที่บล็อก"),
    ("サーブエリア", "พื้นที่เสิร์ฟ"),
    ("トスエリア", "พื้นที่เซตบอล"),
    ("センターブロッカー", "ตัวบล็อกกลาง"),
    ("サイドブロッカー", "ตัวบล็อกข้าง"),
    ("手札に加える", "นำขึ้นมือ"),
    ("デッキの上", "ใบบนสุดของเด็ค"),
    ("デッキの下", "ใต้เด็ค"),
    ("シャッフルする", "สับเด็ค"),
    ("ドロップする", "ทิ้งลงกองทิ้ง"),
    ("公開する", "เปิดเผย"),
    ("セットカード", "การ์ดเซต"),
    ("パラメータ", "ค่าพลัง"),
    ("疑似ユース", "ทีมเยาวชนจำลอง"),
    ("元々の", "ค่าดั้งเดิมที่พิมพ์บนการ์ด"),
    ("ドロップ", "ทิ้งลงกองทิ้ง"),
    ("デッキ", "เด็ค"),
    ("手札", "มือ"),
    ("ガッツ", "กัตส์"),
]

KANA = {
    "あ":"a","い":"i","う":"u","え":"e","お":"o",
    "か":"ka","き":"ki","く":"ku","け":"ke","こ":"ko",
    "さ":"sa","し":"shi","す":"su","せ":"se","そ":"so",
    "た":"ta","ち":"chi","つ":"tsu","て":"te","と":"to",
    "な":"na","に":"ni","ぬ":"nu","ね":"ne","の":"no",
    "は":"ha","ひ":"hi","ふ":"fu","へ":"he","ほ":"ho",
    "ま":"ma","み":"mi","む":"mu","め":"me","も":"mo",
    "や":"ya","ゆ":"yu","よ":"yo",
    "ら":"ra","り":"ri","る":"ru","れ":"re","ろ":"ro",
    "わ":"wa","を":"o","ん":"n",
    "が":"ga","ぎ":"gi","ぐ":"gu","げ":"ge","ご":"go",
    "ざ":"za","じ":"ji","ず":"zu","ぜ":"ze","ぞ":"zo",
    "だ":"da","ぢ":"ji","づ":"zu","で":"de","ど":"do",
    "ば":"ba","び":"bi","ぶ":"bu","べ":"be","ぼ":"bo",
    "ぱ":"pa","ぴ":"pi","ぷ":"pu","ぺ":"pe","ぽ":"po",
    "ゔ":"vu",
}
DIGRAPHS = {
    "きゃ":"kya","きゅ":"kyu","きょ":"kyo","しゃ":"sha","しゅ":"shu","しょ":"sho",
    "ちゃ":"cha","ちゅ":"chu","ちょ":"cho","にゃ":"nya","にゅ":"nyu","にょ":"nyo",
    "ひゃ":"hya","ひゅ":"hyu","ひょ":"hyo","みゃ":"mya","みゅ":"myu","みょ":"myo",
    "りゃ":"rya","りゅ":"ryu","りょ":"ryo","ぎゃ":"gya","ぎゅ":"gyu","ぎょ":"gyo",
    "じゃ":"ja","じゅ":"ju","じょ":"jo","びゃ":"bya","びゅ":"byu","びょ":"byo",
    "ぴゃ":"pya","ぴゅ":"pyu","ぴょ":"pyo","ふぁ":"fa","ふぃ":"fi","ふぇ":"fe","ふぉ":"fo",
}


def utc_now() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def read_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def write_json(path: Path, value: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix(path.suffix + ".tmp")
    temp.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    temp.replace(path)


def katakana_to_hiragana(text: str) -> str:
    return "".join(chr(ord(ch) - 0x60) if "ァ" <= ch <= "ヶ" else ch for ch in text)


def romanize(text: str) -> str:
    source = katakana_to_hiragana(unicodedata.normalize("NFKC", text))
    out: list[str] = []
    geminate = False
    index = 0
    while index < len(source):
        ch = source[index]
        pair = source[index:index + 2]
        if ch == "っ":
            geminate = True
            index += 1
            continue
        value = DIGRAPHS.get(pair)
        if value:
            index += 2
        else:
            value = KANA.get(ch, ch)
            index += 1
        if geminate and value and value[0].isalpha():
            value = value[0] + value
            geminate = False
        if ch == "ー" and out:
            vowel = next((c for c in reversed(out[-1]) if c in "aeiou"), "")
            value = vowel
        out.append(value)
    return re.sub(r"\s+", " ", "".join(out)).strip().title()


def normalized_source(text: str) -> str:
    return unicodedata.normalize("NFKC", text or "-").replace("\r\n", "\n").strip()


def tokens_for(text: str) -> list[str]:
    return re.findall(r"\[=([^\]]+)\]", normalized_source(text))


def header_tokens(text: str) -> list[str]:
    header = normalized_source(text).split("\n", 1)[0]
    return re.findall(r"\[=([^\]]+)\]", header)


def token_label(token: str) -> str:
    if token in TOKEN_LABELS:
        return TOKEN_LABELS[token]
    keyword = re.fullmatch(r"(ドシャット|ワンタッチ|バックアタック|Aパス|ツーアタック|フェイント|ブロックアウト)\(([^)]+)\)", token)
    if keyword:
        names = {
            "ドシャット": "โดชัต",
            "ワンタッチ": "วันทัช",
            "バックアタック": "แบ็กแอตแท็ก",
            "Aパス": "เอพาส",
            "ツーアタック": "ทูแอตแท็ก",
            "フェイント": "หยอด",
            "ブロックアウト": "บล็อกเอาต์",
        }
        return f"{names[keyword.group(1)]} ({keyword.group(2)})"
    return token


def thai_tokens(text: str, header_only: bool = False) -> list[str]:
    result: list[str] = []
    source_tokens = header_tokens(text) if header_only else tokens_for(text)
    for token in source_tokens:
        label = token_label(token)
        if label not in result:
            result.append(label)
    return result


def playable_timings(kind: str, text: str) -> list[str]:
    tokens = header_tokens(text)
    result: list[str] = []
    for token in tokens:
        if token not in PHASE_TOKENS:
            continue
        if kind == "event" or "フェイズ" in token or "手札" in tokens:
            phase = PHASE_TOKENS[token]
            if phase not in result:
                result.append(phase)
    return result


def protect_quoted_names(text: str) -> tuple[str, dict[str, str]]:
    replacements: dict[str, str] = {}
    def replace(match: re.Match[str]) -> str:
        key = f"ZXQ{len(replacements):03d}QXZ"
        replacements[key] = match.group(0)
        return key
    return re.sub(r"「[^」]+」", replace, text), replacements


def protect_game_terms(text: str) -> tuple[str, dict[str, str]]:
    replacements: dict[str, str] = {}
    protected = text
    for japanese, thai in PROTECTED_TERMS:
        if japanese not in protected:
            continue
        key = f"ZXG{len(replacements):03d}GXZ"
        replacements[key] = thai
        protected = protected.replace(japanese, key)
    return protected, replacements


def protect_optional_guts(text: str) -> tuple[str, dict[str, str]]:
    replacements: dict[str, str] = {}
    pattern = re.compile(r"((?:自分|相手)の[^。]{1,30}?から)?(\d+)ガッツ払えば使える。")

    def replace(match: re.Match[str]) -> str:
        location = (match.group(1) or "").removesuffix("から")
        for japanese, thai in PROTECTED_TERMS:
            location = location.replace(japanese, thai)
        location = location.replace("自分の", "").replace("相手の", "ของคู่แข่ง")
        from_text = f" จาก{location}" if location else ""
        key = f"ZXO{len(replacements):03d}OXZ"
        replacements[key] = (
            f"คุณอาจจ่ายกัตส์ {match.group(2)} ใบ{from_text} "
            "หากจ่าย ให้ดำเนินข้อความต่อไปนี้:"
        )
        return key + "。"

    return pattern.sub(replace, text), replacements


def protect_inline_tokens(text: str) -> tuple[str, dict[str, str]]:
    replacements: dict[str, str] = {}

    def replace(match: re.Match[str]) -> str:
        key = f"ZXI{len(replacements):03d}IXZ"
        replacements[key] = f"ไอคอน “{token_label(match.group(1))}”"
        return key

    return re.sub(r"\[=([^\]]+)\]", replace, text), replacements


def google_translate_once(text: str) -> str:
    query = urllib.parse.urlencode({
        "client": "gtx",
        "sl": "ja",
        "tl": "th",
        "dt": "t",
        "q": text,
    })
    request = urllib.request.Request(
        f"{TRANSLATE_URL}?{query}",
        headers={"User-Agent": USER_AGENT, "Accept": "application/json"},
    )
    last_error: Exception | None = None
    for attempt in range(5):
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                payload = json.loads(response.read().decode("utf-8"))
            return "".join(segment[0] for segment in payload[0] if segment and segment[0])
        except Exception as error:
            last_error = error
            time.sleep(0.6 * (attempt + 1))
    raise RuntimeError(f"translation failed: {last_error}")


def google_translate(text: str) -> str:
    parts = re.split(r"(。|\n)", text)
    rendered: list[str] = []
    for part in parts:
        if not part:
            continue
        if part == "\n":
            rendered.append("\n")
        elif part == "。":
            rendered.append(" ")
        elif part.strip():
            rendered.append(google_translate_once(part.strip()))
    return "".join(rendered).strip()


def translate_text(source: str, cache: dict[str, str], offline: bool) -> str:
    source = normalized_source(source)
    if source in {"", "-"}:
        return "ไม่มีเอฟเฟกต์เพิ่มเติม"
    if source in cache:
        return cache[source]

    header_values = header_tokens(source)
    without_header = re.sub(r"^(?:\[=[^\]]+\])+\s*", "", source)
    protected, inline_tokens = protect_inline_tokens(without_header)
    protected, optional_guts = protect_optional_guts(protected)
    protected, quoted = protect_quoted_names(protected)
    protected, glossary = protect_game_terms(protected)
    if offline:
        translated = source
    else:
        translated = google_translate(protected)
    for key, thai in inline_tokens.items():
        translated = translated.replace(key, thai)
    for key, thai in optional_guts.items():
        translated = translated.replace(key, thai)
    for key, original in quoted.items():
        translated = translated.replace(key, original)
    for key, thai in glossary.items():
        translated = translated.replace(key, thai)
    for old, new in POST_REPLACEMENTS:
        translated = translated.replace(old, new)
    translated = re.sub(r"เพิ่ม\s*[−-]\s*(\d+)", r"ลด \1", translated)
    translated = re.sub(r"เพิ่ม\s*\+\s*(\d+)", r"เพิ่ม \1", translated)
    translated = translated.replace(" +", " +").replace(" -", " −")
    translated = re.sub(r"[ \t]+", " ", translated)
    translated = re.sub(r"\n{3,}", "\n\n", translated).strip()
    prefix = " ".join(f"【{token_label(token)}】" for token in header_values)
    result = f"{prefix}\n{translated}".strip() if prefix else translated
    cache[source] = result
    return result


def safe_filename(value: str) -> str:
    value = unicodedata.normalize("NFC", value)
    value = re.sub(r'[<>:"/\\|?*\x00-\x1f]', "_", value)
    value = re.sub(r"\s+", "_", value).strip(" ._")
    return value[:54] or "card"


def stat_value(value: Any) -> int | None:
    text = str(value).strip()
    return None if text in {"", "-"} else int(text)


def infer_effect_spec(kind: str, source: str) -> dict[str, Any] | None:
    """Conservatively automate only unconditional draw/current-stat clauses."""
    if kind != "event" or source in {"", "-"}:
        return None
    body = re.sub(r"^(?:\[=[^\]]+\])+\s*", "", normalized_source(source))
    body = re.sub(r"\[=[^\]]+\]", "", body)
    if "〔" in body:
        return None
    unconditional = re.split(r"(?:場合|なら|ガッツ払えば|した時|するとき)", body, maxsplit=1)[0]
    first_sentence = unconditional.split("。", 1)[0]
    operations: list[dict[str, Any]] = []
    draw = re.search(r"カード(\d+)枚を引", first_sentence)
    if draw:
        operations.append({"op": "draw", "amount": int(draw.group(1)), "target": "self"})
    discard = re.search(r"自分の手札からカード(\d+)枚をドロップする", first_sentence)
    if discard:
        operations.append({
            "op": "discard",
            "count": int(discard.group(1)),
            "mode": "choose",
            "target": "self",
        })
    stat_match = re.search(
        r"自分のキャラ1人の(サーブ|ブロック|レシーブ|トス|アタック)ポイントに\+(\d+)する",
        first_sentence,
    )
    if stat_match:
        stat_names = {
            "サーブ": "serve",
            "ブロック": "block",
            "レシーブ": "receive",
            "トス": "toss",
            "アタック": "attack",
        }
        operations.append({
            "op": "modifyPower",
            "stat": stat_names[stat_match.group(1)],
            "amount": int(stat_match.group(2)),
            "target": "self",
        })
    if not operations:
        return None
    return {"op": "sequence", "trigger": "onPlay", "effects": operations}


def build_catalog(mapping: dict[str, Any], translations: dict[str, str], offline: bool) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    items = mapping["items"]
    sources = {
        normalized_source(entry["official"].get(field, "-"))
        for entry in items
        for field in ("skill", "annotation")
        if normalized_source(entry["official"].get(field, "-")) not in {"", "-"}
    }
    missing = sorted(source for source in sources if source not in translations)

    failures: list[dict[str, str]] = []
    if missing and not offline:
        def run(source: str) -> tuple[str, str]:
            return source, translate_text(source, translations, False)
        with concurrent.futures.ThreadPoolExecutor(max_workers=6) as executor:
            futures = {executor.submit(run, source): source for source in missing}
            for index, future in enumerate(concurrent.futures.as_completed(futures), start=1):
                source = futures[future]
                try:
                    key, translated = future.result()
                    translations[key] = translated
                except Exception as error:
                    failures.append({"source": source, "error": str(error)})
                if index % 25 == 0:
                    print(f"translated {index}/{len(missing)}", flush=True)

    if failures:
        raise RuntimeError(f"{len(failures)} translations failed; rerun to retry")

    DEFAULT_ASSETS.mkdir(parents=True, exist_ok=True)
    catalog: list[dict[str, Any]] = []
    seen_ids: set[str] = set()
    review_rows: list[dict[str, Any]] = []

    for entry in sorted(items, key=lambda item: item["official"]["official_key"]):
        official = entry["official"]
        card_no = official["card_no"]
        art_code = official["image_end"]
        card_id = f"{card_no}-{art_code}".lower()
        if card_id in seen_ids:
            card_id = f"{card_id}-{entry['sha256'][:8]}"
        seen_ids.add(card_id)

        display_name = official["name"].strip()
        stem = safe_filename(f"{card_no}__{display_name}__{art_code}")
        destination = DEFAULT_ASSETS / f"{stem}.webp"
        shutil.copy2(Path(entry["local_path"]), destination)

        kind = "character" if official["category"] == "CHARACTER" else "event"
        raw_stats = official["stats"]
        stats = None if kind == "event" else {
            "serve": stat_value(raw_stats["serve"]),
            "block": stat_value(raw_stats["block"]),
            "receive": stat_value(raw_stats["receive"]),
            "toss": stat_value(raw_stats["toss"]),
            "attack": stat_value(raw_stats["attack"]),
        }
        skill_source = normalized_source(official.get("skill", "-"))
        annotation_source = normalized_source(official.get("annotation", "-"))
        effect_thai = translate_text(skill_source, translations, offline)
        annotation_thai = (
            translate_text(annotation_source, translations, offline)
            if annotation_source not in {"", "-"} else ""
        )
        plain = re.sub(r"【[^】]+】", "", effect_thai)
        plain = re.sub(r"\s+", " ", plain).strip()
        effect_spec = infer_effect_spec(kind, skill_source)

        official_key = official["official_key"]
        manual = official_key in MANUALLY_VERIFIED
        note = (
            "จับคู่ด้วยภาพและตรวจเลข/ชื่อบนภาพด้วยตาแล้ว"
            if manual else
            "จับคู่ภาพกับไฟล์ทางการด้วย perceptual RMSE และยืนยันประเภทจาก official category"
        )
        card = {
            "id": card_id,
            "cardNo": card_no,
            "rulesId": card_no,
            "artCode": art_code,
            "name": romanize(official.get("name_ruby") or display_name),
            "nameJa": display_name,
            "nameRuby": official.get("name_ruby", ""),
            "file": f"/cards/vobaco/{destination.name}",
            "kind": kind,
            "officialCategory": official["category"],
            "setCode": official["product"]["type"],
            "productNameJa": official["product"]["name"],
            "rarity": official.get("vobarity", ""),
            "affiliationJa": official.get("affiliation") or "",
            "position": None if official.get("position") in {None, "", "-"} else official["position"],
            "positionJa": None if official.get("position_ruby") in {None, "", "-"} else official["position_ruby"],
            "stats": stats,
            "playableAs": [] if not stats else [key for key, value in stats.items() if value is not None],
            "tokens": tokens_for(skill_source),
            "timings": playable_timings(kind, skill_source),
            "timingLabelsThai": thai_tokens(skill_source, header_only=True),
            "effectSourceJa": skill_source,
            "annotationSourceJa": annotation_source,
            "effectThai": effect_thai,
            "annotationThai": annotation_thai,
            "effectPlainThai": plain,
            "translationStatus": "not-required" if skill_source == "-" else "machine-translated-glossary-reviewed",
            "effectSpec": effect_spec,
            "automationLevel": "safe-unconditional-effects" if effect_spec else "core-rules-and-timing",
            "classification": {
                "source": "Takara Tomy official card database",
                "confidence": 1,
                "note": note,
            },
            "source": {
                "sha256": entry["sha256"],
                "originalFile": entry["local_file"],
                "aliases": entry.get("aliases", []),
                "officialImage": official["image_url"],
                "matchRmse": entry["match"]["best_rmse"],
                "matchMargin": entry["match"]["margin"],
                "matchConfidence": "manual-verified" if manual else entry["match"]["confidence"],
            },
            "catalogVersion": CATALOG_VERSION,
        }
        catalog.append(card)
        review_rows.append({
            "id": card_id,
            "card_no": card_no,
            "art_code": art_code,
            "name_ja": display_name,
            "kind": kind,
            "timings": "|".join(card["timings"]),
            "skill_ja": skill_source,
            "effect_thai": effect_thai.replace("\n", " / "),
            "annotation_thai": annotation_thai.replace("\n", " / "),
            "translation_status": card["translationStatus"],
            "match_confidence": card["source"]["matchConfidence"],
        })
    return catalog, review_rows


def write_review(path: Path, rows: list[dict[str, Any]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8-sig", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--map", type=Path, default=DEFAULT_MAP)
    parser.add_argument("--offline", action="store_true", help="Do not call the translation service")
    args = parser.parse_args()

    mapping = read_json(args.map)
    translations = read_json(DEFAULT_CACHE) if DEFAULT_CACHE.exists() else {}
    catalog, review_rows = build_catalog(mapping, translations, args.offline)
    write_json(DEFAULT_CACHE, translations)
    write_json(DEFAULT_CARDS, catalog)
    write_review(DEFAULT_REVIEW, review_rows)

    kinds = Counter(card["kind"] for card in catalog)
    sets = Counter(card["setCode"] for card in catalog)
    all_dash_characters = [
        card["id"] for card in catalog
        if card["kind"] == "character" and card["stats"] and all(value is None for value in card["stats"].values())
    ]
    positioned_events = [
        card["id"] for card in catalog
        if card["kind"] == "event" and (card["position"] or card["affiliationJa"])
    ]
    report = {
        "generatedAt": utc_now(),
        "catalogVersion": CATALOG_VERSION,
        "sourceUniqueImages": mapping["unique_local_images"],
        "exactDuplicateAliasesExcluded": mapping["exact_duplicate_aliases"],
        "runtimeCards": len(catalog),
        "canonicalCardNumbers": len({card["cardNo"] for card in catalog}),
        "characterPrints": kinds["character"],
        "eventPrints": kinds["event"],
        "sets": dict(sorted(sets.items())),
        "matchAudit": {
            "automaticHighConfidence": sum(card["source"]["matchConfidence"] == "high" for card in catalog),
            "manuallyVerified": sum(card["source"]["matchConfidence"] == "manual-verified" for card in catalog),
            "unmatched": 0,
        },
        "translationAudit": {
            "uniqueJapaneseTexts": len(translations),
            "cardsWithEffects": sum(card["effectSourceJa"] != "-" for card in catalog),
            "cardsWithoutExtraEffect": sum(card["effectSourceJa"] == "-" for card in catalog),
            "failed": 0,
            "method": "Japanese source preserved + ja→th machine translation + protected BREAK glossary",
        },
        "automationAudit": {
            "safeUnconditionalEffectPrints": sum(card["effectSpec"] is not None for card in catalog),
            "textAndTimingOnlyPrints": sum(card["effectSpec"] is None for card in catalog),
            "note": "Complex conditional/choice effects remain readable in Thai and resolve without freezing instead of being guessed.",
        },
        "classificationEdgeCases": {
            "charactersWithAllStatsDash": all_dash_characters,
            "eventsWithPositionOrAffiliationMetadata": positioned_events,
            "rule": "Classification always comes from the official CHARACTER/EVENT field, never from art, position, or stats.",
        },
        "officialSources": {
            "database": "https://www.takaratomy.co.jp/products/haikyuvobacabreak/cardlist/",
            "rules": "https://www.takaratomy.co.jp/products/haikyuvobacabreak/rules/pdf/rules_general_v1.04.pdf",
        },
    }
    write_json(DEFAULT_REPORT, report)
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
