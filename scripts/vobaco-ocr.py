#!/usr/bin/env python3
"""Identify local Haikyu Vobaca card images using official reference data.

The name is kept as ``vobaco-ocr`` because this is the repository's ingestion
entry point.  The primary method is deliberately not OCR: local images are
matched against the official Takara Tomy catalogue, whose structured records
contain substantially more accurate Japanese text than local OCR engines.

Only the output directory (``analysis/vobaco-ocr`` by default) is written.
Source card images are opened read-only.
"""

from __future__ import annotations

import argparse
import concurrent.futures
import csv
import hashlib
import html
import io
import json
import math
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter, defaultdict
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterable, Sequence

import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageOps, UnidentifiedImageError


OFFICIAL_API = (
    "https://www.takaratomy.co.jp/products/haikyuvobacabreak/"
    "cardlist/itemsearch.php"
)
OFFICIAL_IMAGE_ROOT = (
    "https://www.takaratomy.co.jp/products/haikyuvobacabreak/cardlist/card"
)
FAN_ROOT = "https://www.haikyuvobaca.com"
DEFAULT_SOURCE = Path(r"D:\Haikyu Vobaco-20260706T150829Z-3-001\Haikyu Vobaco")
DEFAULT_OUTPUT = Path("analysis/vobaco-ocr")
DEFAULT_ARTIFACT_ROOT = Path("analysis")
USER_AGENT = (
    "Mozilla/5.0 (compatible; HaikyuVobacaCatalogAudit/1.0; "
    "+local-read-only-image-matcher)"
)
COARSE_SIZE = (16, 22)
FINE_SIZE = (64, 89)
TOP_K = 10


def utc_now() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def write_json(path: Path, value: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix(path.suffix + ".tmp")
    temp.write_text(
        json.dumps(value, ensure_ascii=False, indent=2, sort_keys=False) + "\n",
        encoding="utf-8",
    )
    temp.replace(path)


def write_csv(path: Path, rows: Sequence[dict[str, Any]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fields = [
        "local_file",
        "sha256",
        "official_key",
        "card_no",
        "image_end",
        "name",
        "category",
        "best_rmse",
        "second_rmse",
        "margin",
        "confidence",
        "needs_review",
    ]
    flattened: list[dict[str, Any]] = []
    for row in rows:
        official = row.get("official") or {}
        flattened.append(
            {
                **row,
                "card_no": official.get("card_no"),
                "image_end": official.get("image_end"),
                "name": official.get("name"),
                "category": official.get("category"),
            }
        )
    with path.open("w", encoding="utf-8-sig", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=fields, extrasaction="ignore")
        writer.writeheader()
        writer.writerows(flattened)


def fetch_bytes(url: str, *, timeout: float = 30.0, retries: int = 3) -> bytes:
    last_error: Exception | None = None
    request = urllib.request.Request(
        url,
        headers={"User-Agent": USER_AGENT, "Accept": "*/*"},
    )
    for attempt in range(retries):
        try:
            with urllib.request.urlopen(request, timeout=timeout) as response:
                return response.read()
        except (urllib.error.URLError, TimeoutError, ConnectionError) as error:
            last_error = error
            if attempt + 1 < retries:
                time.sleep(0.75 * (2**attempt))
    raise RuntimeError(f"Unable to fetch {url}: {last_error}")


def fetch_text(url: str, *, timeout: float = 30.0, retries: int = 3) -> str:
    payload = fetch_bytes(url, timeout=timeout, retries=retries)
    return payload.decode("utf-8", errors="replace")


def official_query(page: int) -> str:
    query = urllib.parse.urlencode({"para": "normal,p,a", "p": page})
    return f"{OFFICIAL_API}?{query}"


def normalize_official_item(raw: dict[str, Any]) -> dict[str, Any]:
    card_no = str(raw.get("card_no") or "").strip()
    image_end = str(raw.get("image_end") or "").strip()
    key = f"{card_no}-{image_end}" if image_end else card_no
    result = dict(raw)
    result.update(
        {
            "official_key": key,
            "card_no": card_no,
            "image_end": image_end,
            "image_url": f"{OFFICIAL_IMAGE_ROOT}/{key}.webp",
            "source_url": "https://www.takaratomy.co.jp/products/haikyuvobacabreak/cardlist/",
        }
    )
    return result


def load_official_catalog(
    output: Path,
    *,
    offline: bool,
    refresh: bool,
    limit: int | None,
) -> list[dict[str, Any]]:
    path = output / "official-items.json"
    if path.exists() and (offline or not refresh):
        payload = json.loads(path.read_text(encoding="utf-8"))
        items = payload["items"] if isinstance(payload, dict) else payload
        return items[:limit] if limit else items
    if offline:
        raise FileNotFoundError(f"Offline catalogue cache is missing: {path}")

    first = json.loads(fetch_text(official_query(1)))
    count = int(first.get("count", len(first.get("item", []))))
    per_page = max(1, len(first.get("item", [])) or 20)
    pages = max(1, math.ceil(count / per_page))
    page_payloads: list[dict[str, Any]] = [first]
    for page in range(2, pages + 1):
        page_payloads.append(json.loads(fetch_text(official_query(page))))

    seen: set[str] = set()
    items: list[dict[str, Any]] = []
    for payload in page_payloads:
        records = payload.get("item") or payload.get("items") or []
        for raw in records:
            item = normalize_official_item(raw)
            if item["official_key"] and item["official_key"] not in seen:
                seen.add(item["official_key"])
                items.append(item)
    items.sort(key=lambda item: item["official_key"])
    write_json(
        path,
        {
            "generated_at": utc_now(),
            "source": OFFICIAL_API,
            "reported_count": count,
            "page_count": pages,
            "items": items,
        },
    )
    return items[:limit] if limit else items


def composite_white(image: Image.Image) -> Image.Image:
    rgba = image.convert("RGBA")
    background = Image.new("RGBA", rgba.size, (255, 255, 255, 255))
    return Image.alpha_composite(background, rgba).convert("RGB")


def image_features(image: Image.Image) -> tuple[np.ndarray, np.ndarray]:
    rgb = composite_white(ImageOps.exif_transpose(image))
    coarse = np.asarray(
        rgb.convert("L").resize(COARSE_SIZE, Image.Resampling.LANCZOS),
        dtype=np.uint8,
    ).reshape(-1)
    fine = np.asarray(
        rgb.resize(FINE_SIZE, Image.Resampling.LANCZOS), dtype=np.uint8
    ).reshape(-1)
    return coarse, fine


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for block in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def canonical_path(paths: Sequence[Path]) -> Path:
    def rank(path: Path) -> tuple[int, int, str]:
        duplicate_suffix = bool(re.search(r"\s*\(\d+\)$", path.stem))
        return (int(duplicate_suffix), len(path.name), path.name.casefold())

    return min(paths, key=rank)


def inventory_local(source: Path, output: Path) -> list[dict[str, Any]]:
    if not source.is_dir():
        raise FileNotFoundError(f"Card source directory not found: {source}")
    files = sorted(
        (path for path in source.rglob("*") if path.is_file() and path.suffix.lower() == ".webp"),
        key=lambda path: str(path).casefold(),
    )
    by_sha: dict[str, list[Path]] = defaultdict(list)
    for path in files:
        by_sha[sha256_file(path)].append(path)

    records: list[dict[str, Any]] = []
    for digest, paths in sorted(by_sha.items()):
        chosen = canonical_path(paths)
        try:
            with Image.open(chosen) as image:
                width, height = image.size
                mode = image.mode
                coarse, fine = image_features(image)
        except (OSError, UnidentifiedImageError) as error:
            records.append(
                {
                    "sha256": digest,
                    "canonical_path": str(chosen),
                    "canonical_file": chosen.name,
                    "all_paths": [str(path) for path in paths],
                    "duplicate_files": [path.name for path in paths if path != chosen],
                    "error": str(error),
                }
            )
            continue
        records.append(
            {
                "sha256": digest,
                "canonical_path": str(chosen),
                "canonical_file": chosen.name,
                "all_paths": [str(path) for path in paths],
                "duplicate_files": [path.name for path in paths if path != chosen],
                "width": width,
                "height": height,
                "mode": mode,
                "coarse": coarse,
                "fine": fine,
            }
        )

    write_json(
        output / "local-inventory.json",
        {
            "generated_at": utc_now(),
            "source_directory": str(source),
            "total_files": len(files),
            "unique_sha256": len(records),
            "exact_duplicate_files": len(files) - len(records),
            "items": [
                {key: value for key, value in record.items() if key not in {"coarse", "fine"}}
                for record in records
            ],
        },
    )
    return records


def _feature_worker(item: dict[str, Any]) -> tuple[str, np.ndarray | None, np.ndarray | None, str | None]:
    key = item["official_key"]
    try:
        payload = fetch_bytes(item["image_url"])
        with Image.open(io.BytesIO(payload)) as image:
            coarse, fine = image_features(image)
        return key, coarse, fine, None
    except Exception as error:  # keep a complete error ledger for review
        return key, None, None, str(error)


def load_official_features(
    items: Sequence[dict[str, Any]],
    output: Path,
    *,
    offline: bool,
    refresh: bool,
    workers: int,
) -> tuple[list[dict[str, Any]], np.ndarray, np.ndarray, list[dict[str, str]]]:
    cache = output / "official-features.npz"
    wanted = [item["official_key"] for item in items]
    if cache.exists() and (offline or not refresh):
        with np.load(cache, allow_pickle=False) as data:
            cached_keys = data["keys"].astype(str).tolist()
            if cached_keys == wanted:
                return list(items), data["coarse"], data["fine"], []
        if offline:
            raise RuntimeError("Official feature cache does not match the requested catalogue subset")
    if offline:
        raise FileNotFoundError(f"Offline image feature cache is missing: {cache}")

    completed: dict[str, tuple[np.ndarray, np.ndarray]] = {}
    errors: list[dict[str, str]] = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=max(1, workers)) as pool:
        futures = {pool.submit(_feature_worker, item): item for item in items}
        done = 0
        for future in concurrent.futures.as_completed(futures):
            key, coarse, fine, error = future.result()
            done += 1
            if error or coarse is None or fine is None:
                errors.append({"official_key": key, "error": error or "unknown image error"})
            else:
                completed[key] = (coarse, fine)
            if done % 50 == 0 or done == len(items):
                print(f"official images: {done}/{len(items)}", file=sys.stderr)

    usable = [item for item in items if item["official_key"] in completed]
    keys = [item["official_key"] for item in usable]
    coarse = np.stack([completed[key][0] for key in keys])
    fine = np.stack([completed[key][1] for key in keys])
    cache.parent.mkdir(parents=True, exist_ok=True)
    np.savez_compressed(cache, keys=np.asarray(keys), coarse=coarse, fine=fine)
    write_json(output / "official-image-errors.json", errors)
    return usable, coarse, fine, errors


def pairwise_rmse(left: np.ndarray, right: np.ndarray) -> np.ndarray:
    left32 = left.astype(np.float32) / 255.0
    right32 = right.astype(np.float32) / 255.0
    left_energy = np.einsum("ij,ij->i", left32, left32)[:, None]
    right_energy = np.einsum("ij,ij->i", right32, right32)[None, :]
    squared = (left_energy + right_energy - 2.0 * (left32 @ right32.T)) / left32.shape[1]
    return np.sqrt(np.maximum(squared, 0.0))


def confidence_label(best: float, second: float) -> tuple[str, float, bool, list[str]]:
    margin = max(0.0, second - best)
    reasons: list[str] = []
    if best <= 0.035 and margin >= 0.060:
        label = "high"
    elif best <= 0.070 and margin >= 0.030:
        label = "medium"
        reasons.append("medium_confidence_manual_check")
    else:
        label = "review"
        if best > 0.070:
            reasons.append("image_distance_high")
        if margin < 0.030:
            reasons.append("top_candidates_too_close")
    distance_score = float(np.clip(1.0 - best / 0.12, 0.0, 1.0))
    separation_score = float(np.clip(margin / 0.10, 0.0, 1.0))
    score = round(0.70 * distance_score + 0.30 * separation_score, 4)
    return label, score, label != "high", reasons


def match_cards(
    local: Sequence[dict[str, Any]],
    official: Sequence[dict[str, Any]],
    official_coarse: np.ndarray,
    official_fine: np.ndarray,
) -> list[dict[str, Any]]:
    valid_local = [record for record in local if "coarse" in record and "fine" in record]
    if not valid_local or not official:
        return []
    local_coarse = np.stack([record["coarse"] for record in valid_local])
    coarse_distances = pairwise_rmse(local_coarse, official_coarse)
    results: list[dict[str, Any]] = []
    top_k = min(TOP_K, len(official))
    for row_index, record in enumerate(valid_local):
        candidate_indices = np.argpartition(coarse_distances[row_index], top_k - 1)[:top_k]
        candidate_fine = official_fine[candidate_indices]
        local_fine = record["fine"].astype(np.float32) / 255.0
        deltas = candidate_fine.astype(np.float32) / 255.0 - local_fine[None, :]
        fine_distances = np.sqrt(np.mean(deltas * deltas, axis=1))
        order = np.argsort(fine_distances)
        ranked = [
            {
                "official_index": int(candidate_indices[position]),
                "official_key": official[int(candidate_indices[position])]["official_key"],
                "rmse": round(float(fine_distances[position]), 6),
            }
            for position in order[: min(5, len(order))]
        ]
        best = ranked[0]["rmse"]
        second = ranked[1]["rmse"] if len(ranked) > 1 else 1.0
        label, score, needs_review, reasons = confidence_label(best, second)
        match = official[ranked[0]["official_index"]]
        results.append(
            {
                "local_file": record["canonical_file"],
                "local_path": record["canonical_path"],
                "sha256": record["sha256"],
                "duplicate_files": record["duplicate_files"],
                "dimensions": [record["width"], record["height"]],
                "official_key": match["official_key"],
                "best_rmse": best,
                "second_rmse": second,
                "margin": round(second - best, 6),
                "confidence": label,
                "confidence_score": score,
                "needs_review": needs_review,
                "review_reasons": reasons,
                "top_candidates": ranked,
                "official": match,
            }
        )

    collisions: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for result in results:
        collisions[result["official_key"]].append(result)
    for key, grouped in collisions.items():
        if len(grouped) <= 1:
            continue
        for result in grouped:
            if "multiple_local_images_match_same_official" not in result["review_reasons"]:
                result["review_reasons"].append("multiple_local_images_match_same_official")
            result["needs_review"] = True
            if result["confidence"] == "high":
                result["confidence"] = "medium"
    return sorted(results, key=lambda result: result["local_file"].casefold())


def decode_nuxt_value(raw: list[Any], index: Any, memo: dict[int, Any], active: set[int]) -> Any:
    if not isinstance(index, int):
        return index
    if index < 0:
        return None
    if index >= len(raw):
        return index
    if index in memo:
        return memo[index]
    if index in active:
        return None
    active.add(index)
    value = raw[index]
    if isinstance(value, dict):
        decoded = {key: decode_nuxt_value(raw, ref, memo, active) for key, ref in value.items()}
    elif isinstance(value, list):
        if value and value[0] in {"Reactive", "ShallowReactive", "Ref", "ShallowRef"}:
            decoded = decode_nuxt_value(raw, value[1], memo, active) if len(value) > 1 else None
        elif value and value[0] in {"Set", "Map"}:
            decoded = [decode_nuxt_value(raw, ref, memo, active) for ref in value[1:]]
        else:
            decoded = [decode_nuxt_value(raw, ref, memo, active) for ref in value]
    else:
        decoded = value
    active.remove(index)
    memo[index] = decoded
    return decoded


def parse_fan_detail(page: str, source_url: str) -> dict[str, Any] | None:
    match = re.search(
        r'<script[^>]+id=["\']__NUXT_DATA__["\'][^>]*>(.*?)</script>',
        page,
        flags=re.DOTALL | re.IGNORECASE,
    )
    if not match:
        return None
    raw = json.loads(html.unescape(match.group(1)))
    for index, value in enumerate(raw):
        if isinstance(value, dict) and {"number", "cover", "skillDesc"}.issubset(value):
            decoded = decode_nuxt_value(raw, index, {}, set())
            if isinstance(decoded, dict):
                decoded["source_url"] = source_url
                return decoded
    return None


def load_fan_translations(
    output: Path,
    *,
    offline: bool,
    refresh: bool,
    workers: int,
    limit: int | None = None,
) -> dict[str, dict[str, Any]]:
    path = output / "fan-items.json"
    if path.exists() and (offline or not refresh):
        payload = json.loads(path.read_text(encoding="utf-8"))
        items = payload.get("items", payload)
        return {item["official_key"]: item for item in items if item.get("official_key")}
    if offline:
        return {}

    ids: set[str] = set()
    for page_number in range(1, 30):
        url = f"{FAN_ROOT}/en/cardlist?page={page_number}"
        page = fetch_text(url)
        page_ids = set(re.findall(r'href=["\']/en/card/(\d+)["\']', page))
        new_ids = page_ids - ids
        ids.update(page_ids)
        if not page_ids or (page_number > 1 and not new_ids):
            break
        if limit and len(ids) >= limit:
            break
    ordered_ids = sorted(ids, key=int)[:limit] if limit else sorted(ids, key=int)

    def fetch_detail(card_id: str) -> dict[str, Any] | None:
        url = f"{FAN_ROOT}/en/card/{card_id}"
        return parse_fan_detail(fetch_text(url), url)

    records: list[dict[str, Any]] = []
    errors: list[dict[str, str]] = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=max(1, workers)) as pool:
        futures = {pool.submit(fetch_detail, card_id): card_id for card_id in ordered_ids}
        for future in concurrent.futures.as_completed(futures):
            card_id = futures[future]
            try:
                item = future.result()
                if not item:
                    raise ValueError("card detail not found in Nuxt data")
                cover = str(item.get("cover") or "")
                basename = Path(urllib.parse.urlparse(cover).path).stem
                item["official_key"] = basename
                item["fan_card_id"] = card_id
                records.append(item)
            except Exception as error:
                errors.append({"fan_card_id": card_id, "error": str(error)})
    records.sort(key=lambda item: str(item.get("official_key", "")))
    write_json(
        path,
        {
            "generated_at": utc_now(),
            "source": f"{FAN_ROOT}/en/cardlist",
            "note": "Unofficial English fan translations; Japanese official data remains authoritative.",
            "items": records,
            "errors": errors,
        },
    )
    return {item["official_key"]: item for item in records if item.get("official_key")}


def merge_fan_translation(result: dict[str, Any], fan: dict[str, dict[str, Any]]) -> None:
    item = fan.get(result["official_key"])
    if not item:
        return
    result["english"] = {
        "name": item.get("name"),
        "type": item.get("type"),
        "skill": item.get("skillDesc"),
        "trigger": item.get("trigger"),
        "position": item.get("position"),
        "stats": {
            "serve": item.get("serve"),
            "block": item.get("block"),
            "receive": item.get("receive"),
            "toss": item.get("setBall"),
            "attack": item.get("deflect"),
        },
        "source_url": item.get("source_url"),
        "source_kind": "unofficial_fan_translation",
    }


def apply_manual_verifications(
    matches: Sequence[dict[str, Any]], path: Path
) -> dict[str, int]:
    """Resolve review flags without erasing the algorithmic confidence record."""
    if not path.exists():
        return {"loaded": 0, "verified": 0, "stale_or_mismatched": 0}
    payload = json.loads(path.read_text(encoding="utf-8"))
    records = payload.get("items", payload) if isinstance(payload, dict) else payload
    by_sha = {match["sha256"]: match for match in matches}
    counts = {"loaded": len(records), "verified": 0, "stale_or_mismatched": 0}
    for record in records:
        match = by_sha.get(record.get("sha256"))
        if match is None or match["official_key"] != record.get("official_key"):
            counts["stale_or_mismatched"] += 1
            continue
        match["manual_verification"] = record
        if record.get("status") == "verified":
            match["needs_review"] = False
            match["review_resolution"] = "manual_verified"
            counts["verified"] += 1
    return counts


def make_review_sheets(results: Sequence[dict[str, Any]], output: Path) -> list[str]:
    review = [result for result in results if result["needs_review"]]
    sheet_dir = output / "review-contact-sheets"
    sheet_dir.mkdir(parents=True, exist_ok=True)
    generated: list[str] = []
    columns, rows = 4, 3
    tile_width, image_height, label_height = 210, 294, 72
    per_page = columns * rows
    font = ImageFont.load_default()
    for page_number, start in enumerate(range(0, len(review), per_page), start=1):
        page_items = review[start : start + per_page]
        sheet = Image.new(
            "RGB",
            (columns * tile_width, rows * (image_height + label_height)),
            "white",
        )
        draw = ImageDraw.Draw(sheet)
        for offset, item in enumerate(page_items):
            col, row = offset % columns, offset // columns
            x, y = col * tile_width, row * (image_height + label_height)
            try:
                with Image.open(item["local_path"]) as image:
                    thumb = ImageOps.contain(composite_white(image), (tile_width - 10, image_height - 8))
                sheet.paste(thumb, (x + (tile_width - thumb.width) // 2, y + 4))
            except OSError:
                pass
            label = (
                f"{item['local_file'][:24]}\n"
                f"{item['official_key']}  rmse={item['best_rmse']:.4f}\n"
                f"{','.join(item['review_reasons'])[:55]}"
            )
            draw.multiline_text((x + 5, y + image_height + 2), label, fill="black", font=font, spacing=2)
            draw.rectangle((x, y, x + tile_width - 1, y + image_height + label_height - 1), outline="#bbbbbb")
        path = sheet_dir / f"review-{page_number:02d}.jpg"
        sheet.save(path, quality=90)
        generated.append(str(path))
    return generated


def create_summary(
    source: Path,
    local: Sequence[dict[str, Any]],
    official: Sequence[dict[str, Any]],
    matches: Sequence[dict[str, Any]],
    fan: dict[str, dict[str, Any]],
    review_sheets: Sequence[str],
    manual_verification: dict[str, int],
) -> dict[str, Any]:
    confidence = Counter(match["confidence"] for match in matches)
    review_reasons = Counter(
        reason for match in matches for reason in match.get("review_reasons", [])
    )
    duplicate_files = sum(len(item.get("duplicate_files", [])) for item in local)
    english_coverage = sum("english" in match for match in matches)
    return {
        "generated_at": utc_now(),
        "method": "official_catalogue_perceptual_image_matching",
        "method_note": (
            "Japanese OCR is not used for accepted records. Structured official metadata is joined "
            "after image matching; OCR/manual vision is reserved for the review queue."
        ),
        "source_directory": str(source),
        "local_total_files": len(local) + duplicate_files,
        "local_unique_images": len(local),
        "local_exact_duplicates": duplicate_files,
        "official_reference_images": len(official),
        "matched_unique_images": len(matches),
        "confidence_counts": dict(confidence),
        "needs_review": sum(match["needs_review"] for match in matches),
        "review_reason_counts": dict(review_reasons),
        "unofficial_english_translation_records": len(fan),
        "matched_with_english_translation": english_coverage,
        "manual_verification": manual_verification,
        "review_contact_sheets": list(review_sheets),
        "thresholds": {
            "high": "best RMSE <= 0.035 and margin >= 0.060",
            "medium": "best RMSE <= 0.070 and margin >= 0.030",
            "review": "anything else, or collision",
        },
    }


def selected_official_fields(item: dict[str, Any]) -> dict[str, Any]:
    """Return the stable, game-relevant subset requested by the audit."""
    return {
        "official_key": item.get("official_key"),
        "card_no": item.get("card_no"),
        "image_end": item.get("image_end"),
        "image_url": item.get("image_url"),
        "name": item.get("name"),
        "name_ruby": item.get("name_ruby"),
        "category": item.get("category"),
        "vobarity": item.get("vobarity"),
        "stats": {
            "serve": item.get("serve"),
            "block": item.get("block"),
            "receive": item.get("receive"),
            "toss": item.get("toss"),
            "attack": item.get("attack"),
        },
        "position": item.get("position"),
        "position_ruby": item.get("position_ruby"),
        "affiliation": item.get("affiliation"),
        "affiliation_ruby": item.get("affiliation_ruby"),
        "skill": item.get("skill"),
        "annotation": item.get("annotation"),
        "colors": item.get("colors"),
        "product": {
            "type": item.get("product_type"),
            "name": item.get("product_name"),
            "order": item.get("product_order"),
            "package": item.get("package"),
        },
        "illustrator": item.get("illustrator"),
        "source_url": item.get("source_url"),
    }


def write_requested_audit_artifacts(
    artifact_root: Path,
    official: Sequence[dict[str, Any]],
    local: Sequence[dict[str, Any]],
    matches: Sequence[dict[str, Any]],
) -> None:
    """Write the compact files consumed by the parent card-data audit."""
    artifact_root.mkdir(parents=True, exist_ok=True)
    write_json(
        artifact_root / "official-cards.json",
        {
            "generated_at": utc_now(),
            "source": OFFICIAL_API,
            "count": len(official),
            "items": official,
        },
    )

    by_sha = {match["sha256"]: match for match in matches}
    mapped: list[dict[str, Any]] = []
    low_confidence: list[dict[str, Any]] = []
    for record in sorted(local, key=lambda value: value["canonical_file"].casefold()):
        match = by_sha.get(record["sha256"])
        base = {
            "local_file": record["canonical_file"],
            "local_path": record["canonical_path"],
            "sha256": record["sha256"],
            "aliases": record.get("duplicate_files", []),
            "all_local_files": [Path(path).name for path in record.get("all_paths", [])],
            "dimensions": [record.get("width"), record.get("height")],
        }
        if match is None:
            item = {
                **base,
                "status": "unmatched",
                "match": None,
                "official": None,
                "review_reasons": [record.get("error", "no_image_match")],
            }
            mapped.append(item)
            low_confidence.append(item)
            continue

        item = {
            **base,
            "status": "review" if match["needs_review"] else "matched",
            "match": {
                "official_key": match["official_key"],
                "best_rmse": match["best_rmse"],
                "second_rmse": match["second_rmse"],
                "margin": match["margin"],
                "confidence": match["confidence"],
                "confidence_score": match["confidence_score"],
                "needs_review": match["needs_review"],
                "top_candidates": match["top_candidates"],
                "manual_verification": match.get("manual_verification"),
                "review_resolution": match.get("review_resolution"),
            },
            "official": selected_official_fields(match["official"]),
            "review_reasons": match["review_reasons"],
        }
        mapped.append(item)
        if match["confidence"] != "high" or match["needs_review"]:
            low_confidence.append(item)

    write_json(
        artifact_root / "official-local-map.json",
        {
            "generated_at": utc_now(),
            "source_directory": str(Path(local[0]["canonical_path"]).parent if local else ""),
            "unique_local_images": len(mapped),
            "exact_duplicate_aliases": sum(len(item["aliases"]) for item in mapped),
            "items": mapped,
        },
    )
    write_json(
        artifact_root / "unmatched-or-low-confidence.json",
        {
            "generated_at": utc_now(),
            "count": len(low_confidence),
            "items": low_confidence,
        },
    )


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, default=DEFAULT_SOURCE)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument(
        "--artifact-root",
        type=Path,
        default=DEFAULT_ARTIFACT_ROOT,
        help="Directory for official-cards.json and the final local/official map",
    )
    parser.add_argument("--offline", action="store_true", help="Use existing official/fan caches only")
    parser.add_argument("--refresh", action="store_true", help="Refresh network-derived caches")
    parser.add_argument("--fan-translations", action="store_true", help="Add unofficial English fan translations")
    parser.add_argument("--fan-limit", type=int, default=None, help="Limit fan detail pages for a trial run")
    parser.add_argument("--official-limit", type=int, default=None, help="Limit official cards for a trial run")
    parser.add_argument("--workers", type=int, default=6)
    parser.add_argument(
        "--manual-verifications",
        type=Path,
        default=None,
        help="Optional JSON review decisions (defaults to OUTPUT/manual-verifications.json)",
    )
    parser.add_argument("--no-review-sheets", action="store_true")
    args = parser.parse_args(argv)

    args.output.mkdir(parents=True, exist_ok=True)
    official = load_official_catalog(
        args.output,
        offline=args.offline,
        refresh=args.refresh,
        limit=args.official_limit,
    )
    feature_items, official_coarse, official_fine, image_errors = load_official_features(
        official,
        args.output,
        offline=args.offline,
        refresh=args.refresh,
        workers=args.workers,
    )
    local = inventory_local(args.source, args.output)
    matches = match_cards(local, feature_items, official_coarse, official_fine)
    manual_verification = apply_manual_verifications(
        matches,
        args.manual_verifications or (args.output / "manual-verifications.json"),
    )

    fan: dict[str, dict[str, Any]] = {}
    if args.fan_translations:
        fan = load_fan_translations(
            args.output,
            offline=args.offline,
            refresh=args.refresh,
            workers=args.workers,
            limit=args.fan_limit,
        )
        for match in matches:
            merge_fan_translation(match, fan)

    review = [match for match in matches if match["needs_review"]]
    sheets = [] if args.no_review_sheets else make_review_sheets(matches, args.output)
    write_json(
        args.output / "matches.json",
        {
            "generated_at": utc_now(),
            "count": len(matches),
            "items": matches,
        },
    )
    write_json(
        args.output / "review-queue.json",
        {
            "generated_at": utc_now(),
            "count": len(review),
            "items": review,
        },
    )
    write_csv(args.output / "matches.csv", matches)
    write_requested_audit_artifacts(args.artifact_root, official, local, matches)
    summary = create_summary(
        args.source,
        local,
        feature_items,
        matches,
        fan,
        sheets,
        manual_verification,
    )
    summary["official_image_errors"] = len(image_errors)
    write_json(args.output / "summary.json", summary)
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
