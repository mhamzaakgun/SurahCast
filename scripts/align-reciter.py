#!/usr/bin/env python3
"""
align-reciter.py — EveryAyah Word-by-Word CTC Forced Alignment Pipeline

Generates static word-level alignment JSONs for any EveryAyah reciter using
MMS-300m CTC forced alignment (`ctc-forced-aligner`), aligned directly to
Quran.com API v4 1-based Uthmani word positions.

Output format (`public/data/ea-timings/{reciterId}.json`):
  {
    "36": {
      "1": [[1, 0, 3850]],
      "2": [[1, 0, 1420], [2, 1420, 3910]]
    }
  }
where each segment is strictly `[wordPosition1Based, startMs, endMs]`.

Examples:
  # Quick 30-second test on Surah Ya-Sin (36):
  python scripts/align-reciter.py --reciter-id ea-ayman-sowaid --folder Ayman_Sowaid_64kbps --surahs 36

  # Full Quran (all 114 surahs, resumable):
  python scripts/align-reciter.py --reciter-id ea-ayman-sowaid --folder Ayman_Sowaid_64kbps --surahs 1-114

  # Single-surah patch (e.g. Saad Al-Ghamdi Surah 3):
  python scripts/align-reciter.py --reciter-id ea-saad-alghamdi --folder Ghamadi_40kbps --surahs 3
"""

from __future__ import annotations

import argparse
import concurrent.futures
import json
import re
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Dict, List, Optional, Tuple

SCRIPT_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = SCRIPT_DIR.parent
PUBLIC_DATA_DIR = PROJECT_ROOT / "public" / "data"
EA_TIMINGS_DIR = PUBLIC_DATA_DIR / "ea-timings"
RECITERS_JSON = PUBLIC_DATA_DIR / "reciters.json"
CACHE_DIR = PROJECT_ROOT / ".align-cache"

EVERYAYAH_BASE = "https://everyayah.com/data"
QURAN_COM_V4 = "https://api.quran.com/api/v4"
USER_AGENT = "quran-focus-aligner/1.0"

# Quranic waqf/pause symbols and decorative marks stripped before romanization
QURAN_ANNOTATION_RE = re.compile(
    r"[\u0610-\u061A\u06D6-\u06ED\u06DE\u06E9\u0640\u06DF-\u06E8\u06EA-\u06ED]"
)
HARAKAT_RE = re.compile(r"[\u064B-\u065F\u0670]")


def parse_surah_spec(spec: str) -> List[int]:
    """Parses strings like '36', '1-114', '1,36,67', or '1,36-38,112-114'."""
    surahs: set[int] = set()
    for part in spec.split(","):
        part = part.strip()
        if not part:
            continue
        if "-" in part:
            start_s, end_s = part.split("-", 1)
            start, end = int(start_s), int(end_s)
            if not (1 <= start <= end <= 114):
                raise ValueError(f"Invalid surah range: {part}")
            surahs.update(range(start, end + 1))
        else:
            num = int(part)
            if not (1 <= num <= 114):
                raise ValueError(f"Invalid surah number: {num}")
            surahs.add(num)
    if not surahs:
        raise ValueError("No valid surahs specified.")
    return sorted(surahs)


def http_get_bytes(url: str, timeout: int = 25, retries: int = 3) -> bytes:
    last_err: Optional[Exception] = None
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return resp.read()
        except (urllib.error.URLError, TimeoutError, OSError) as err:
            last_err = err
            if attempt + 1 < retries:
                time.sleep(0.5 * (attempt + 1))
    raise RuntimeError(f"Failed to download {url}: {last_err}")


def fetch_quran_com_surah_words(surah: int) -> Dict[int, List[Tuple[int, str]]]:
    """
    Fetches exact 1-based word positions and Uthmani text for a surah from
    Quran.com API v4 so indices match the web app 100% verbatim.
    Returns: { verse_number: [(position_1based, text_uthmani), ...] }
    """
    cache_file = CACHE_DIR / "text" / f"surah-{surah:03d}.json"
    if cache_file.exists():
        raw = json.loads(cache_file.read_text(encoding="utf-8"))
        return {int(k): [(int(p), t) for p, t in v] for k, v in raw.items()}

    verses: Dict[int, List[Tuple[int, str]]] = {}
    page = 1
    while True:
        url = (
            f"{QURAN_COM_V4}/verses/by_chapter/{surah}"
            f"?words=true&word_fields=text_uthmani&per_page=50&page={page}"
        )
        data = json.loads(http_get_bytes(url).decode("utf-8"))
        for v in data.get("verses", []):
            v_num = int(v["verse_number"])
            words = [
                (int(w["position"]), str(w["text_uthmani"]))
                for w in v.get("words", [])
                if w.get("char_type_name") == "word"
            ]
            words.sort(key=lambda item: item[0])
            verses[v_num] = words
        next_page = (data.get("pagination") or {}).get("next_page")
        if not next_page:
            break
        page = int(next_page)

    cache_file.parent.mkdir(parents=True, exist_ok=True)
    cache_file.write_text(
        json.dumps({str(k): v for k, v in verses.items()}, ensure_ascii=False),
        encoding="utf-8",
    )
    return verses


def normalize_arabic_word(text_uthmani: str) -> str:
    """
    Normalizes an Uthmani Quranic word into clean Arabic text for CTC alignment
    (keeps core letters, removes pause marks/tatweel/superscripts, collapses internal spaces
    such as 'إِلْ يَاسِينَ' into a single alignable token so word count stays 1:1).
    """
    cleaned = QURAN_ANNOTATION_RE.sub("", text_uthmani)
    # Replace dagger alif with normal alif when helpful, then remove diacritics
    cleaned = cleaned.replace("\u0670", "ا")
    cleaned = HARAKAT_RE.sub("", cleaned)
    cleaned = (
        cleaned.replace("ٱ", "ا")
        .replace("أ", "ا")
        .replace("إ", "ا")
        .replace("آ", "ا")
        .replace("ى", "ي")
    )
    # Remove any whitespace inside a single Quran.com word (e.g. 37:130)
    cleaned = re.sub(r"\s+", "", cleaned).strip()
    return cleaned or text_uthmani.strip()


def download_ayah_mp3(folder: str, surah: int, ayah: int) -> Path:
    clean_folder = folder.strip("/")
    safe_dir = clean_folder.replace("/", "__")
    out_path = CACHE_DIR / "audio" / safe_dir / f"{surah:03d}{ayah:03d}.mp3"
    if out_path.exists() and out_path.stat().st_size > 256:
        return out_path
    out_path.parent.mkdir(parents=True, exist_ok=True)
    url = f"{EVERYAYAH_BASE}/{clean_folder}/{surah:03d}{ayah:03d}.mp3"
    data = http_get_bytes(url, timeout=20, retries=3)
    out_path.write_bytes(data)
    return out_path


def download_surah_audio(
    folder: str, surah: int, ayah_numbers: List[int], workers: int = 8
) -> Dict[int, Path]:
    paths: Dict[int, Path] = {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as pool:
        futs = {
            pool.submit(download_ayah_mp3, folder, surah, ayah): ayah
            for ayah in ayah_numbers
        }
        for fut in concurrent.futures.as_completed(futs):
            ayah = futs[fut]
            paths[ayah] = fut.result()
    return paths


def align_single_ayah(
    audio_path: Path,
    words: List[Tuple[int, str]],
    alignment_model,
    alignment_tokenizer,
    device: str,
    batch_size: int,
    start_offset_ms: int,
) -> List[List[int]]:
    """
    Runs MMS-300m CTC forced alignment on one EveryAyah MP3 and returns
    [[wordPosition1Based, startMs, endMs], ...].
    """
    import torch
    from ctc_forced_aligner import (
        generate_emissions,
        get_alignments,
        get_spans,
        load_audio,
        postprocess_results,
        preprocess_text,
    )

    audio_waveform = load_audio(str(audio_path), alignment_model.dtype, device)
    audio_duration_ms = max(100, int(round(audio_waveform.shape[-1] / 16.0)))

    # Keep exact 1-to-1 correspondence between normalized tokens and Quran.com 1-based positions
    norm_tokens = [normalize_arabic_word(text) for _, text in words]
    joined_text = " ".join(norm_tokens)

    with torch.inference_mode():
        emissions, stride = generate_emissions(
            alignment_model,
            audio_waveform,
            batch_size=batch_size,
        )

    tokens_starred, text_starred = preprocess_text(
        joined_text,
        romanize=True,
        language="ara",
    )

    segments, scores, blank_token = get_alignments(
        emissions,
        tokens_starred,
        alignment_tokenizer,
    )
    spans = get_spans(tokens_starred, segments, blank_token)
    word_timestamps = postprocess_results(text_starred, spans, stride, scores)

    if len(word_timestamps) != len(words):
        # Fallback: proportional interpolation if tokenizer split unexpectedly
        step = audio_duration_ms / max(1, len(words))
        return [
            [pos, int(round(i * step)), int(round((i + 1) * step))]
            for i, (pos, _) in enumerate(words)
        ]

    out_segments: List[List[int]] = []
    for idx, (word_pos, _) in enumerate(words):
        wt = word_timestamps[idx]
        raw_start = int(round(float(wt["start"]) * 1000.0)) + start_offset_ms
        raw_end = int(round(float(wt["end"]) * 1000.0))
        start_ms = max(0, min(raw_start, audio_duration_ms - 20))
        end_ms = max(start_ms + 20, min(raw_end, audio_duration_ms))
        if out_segments and start_ms < out_segments[-1][1]:
            start_ms = out_segments[-1][2]
            end_ms = max(start_ms + 20, end_ms)
        out_segments.append([word_pos, start_ms, end_ms])

    return out_segments


def update_reciters_catalog(
    reciter_id: str,
    folder: str,
    name: Optional[str] = None,
    arabic_name: Optional[str] = None,
    country: Optional[str] = None,
) -> None:
    """Upgrades the matching reciter entry in public/data/reciters.json to word-sync."""
    if not RECITERS_JSON.exists():
        print(f"Warning: {RECITERS_JSON} not found; skipping catalog update.")
        return

    catalog = json.loads(RECITERS_JSON.read_text(encoding="utf-8"))
    timing_rel = f"./data/ea-timings/{reciter_id}.json"

    found = None
    for item in catalog:
        if item.get("id") == reciter_id:
            found = item
            break

    if found is not None:
        found["mode"] = "word-sync"
        found["everyAyahFolder"] = folder
        found["eaTimingFile"] = timing_rel
        old_note = str(found.get("recordingNote") or "Stüdyo")
        prefix = old_note.split("·")[0].strip() or "Stüdyo"
        found["recordingNote"] = f"{prefix} · Kelime Takipli (EveryAyah)"
        print(f"Updated existing catalog entry: {reciter_id} -> word-sync ({timing_rel})")
    else:
        entry = {
            "id": reciter_id,
            "name": name or reciter_id,
            "arabicName": arabic_name or (name or reciter_id),
            "mode": "word-sync",
            "qdcId": None,
            "everyAyahFolder": folder,
            "eaTimingFile": timing_rel,
            "mp3QuranServer": None,
            "availableSurahs": None,
            "style": "Murattal",
            "riwayah": "Hafs",
            "country": country or "Suudi Arabistan",
            "recordingNote": "Stüdyo · Kelime Takipli (EveryAyah)",
            "featured": False,
        }
        # Insert right after the last word-sync entry
        insert_idx = 0
        for i, item in enumerate(catalog):
            if item.get("mode") == "word-sync":
                insert_idx = i + 1
        catalog.insert(insert_idx, entry)
        print(f"Added new word-sync catalog entry: {reciter_id} at index {insert_idx}")

    # Keep all word-sync reciters grouped cleanly first while preserving relative order
    order_rank = {"word-sync": 0, "ayah-sync": 1, "surah-stream": 2}
    catalog.sort(key=lambda r: order_rank.get(r.get("mode", "surah-stream"), 3))
    RECITERS_JSON.write_text(
        json.dumps(catalog, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Run CTC forced alignment on an EveryAyah reciter and output static timing JSON."
    )
    parser.add_argument("--reciter-id", required=True, help="Reciter ID, e.g. ea-ayman-sowaid")
    parser.add_argument(
        "--folder",
        required=True,
        help="Exact EveryAyah subfolder, e.g. Ayman_Sowaid_64kbps",
    )
    parser.add_argument(
        "--surahs",
        default="1-114",
        help="Surah selection: e.g. '36', '1-114', '1,36,67' (default: 1-114)",
    )
    parser.add_argument(
        "--device",
        default="auto",
        choices=["auto", "cuda", "cpu"],
        help="Compute device (default: auto)",
    )
    parser.add_argument(
        "--batch-size",
        type=int,
        default=16,
        help="Inference batch size for MMS-300m emissions (default: 16)",
    )
    parser.add_argument(
        "--start-offset-ms",
        type=int,
        default=50,
        help="Empirical start-time calibration offset in ms (default: 50)",
    )
    parser.add_argument(
        "--download-workers",
        type=int,
        default=8,
        help="Concurrent EveryAyah MP3 download threads (default: 8)",
    )
    parser.add_argument(
        "--overwrite-surahs",
        action="store_true",
        help="Re-align surahs even if already present in the output JSON",
    )
    parser.add_argument(
        "--no-update-catalog",
        action="store_true",
        help="Do not modify public/data/reciters.json",
    )
    parser.add_argument("--name", default=None, help="Display name (only if adding a brand-new reciter)")
    parser.add_argument("--arabic-name", default=None, help="Arabic name (only if adding a brand-new reciter)")
    parser.add_argument("--country", default=None, help="Country label in Turkish (only if new reciter)")
    args = parser.parse_args()

    try:
        surahs = parse_surah_spec(args.surahs)
    except ValueError as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 2

    # Check ML dependencies early with actionable install guidance
    try:
        import torch
        from ctc_forced_aligner import load_alignment_model
    except ImportError as exc:
        print(
            "Missing required Python packages for forced alignment.\n"
            f"ImportError: {exc}\n\n"
            "Install dependencies with:\n"
            "  pip install torch torchaudio git+https://github.com/MahmoudAshraf97/ctc-forced-aligner.git\n"
            "Make sure `ffmpeg` is also installed on your system PATH.",
            file=sys.stderr,
        )
        return 1

    device = args.device
    if device == "auto":
        device = "cuda" if torch.cuda.is_available() else "cpu"
    dtype = torch.float16 if device == "cuda" else torch.float32

    EA_TIMINGS_DIR.mkdir(parents=True, exist_ok=True)
    out_file = EA_TIMINGS_DIR / f"{args.reciter_id}.json"

    # Load existing timing JSON so runs are incremental & resumable
    if out_file.exists():
        timings_data: Dict[str, Dict[str, List[List[int]]]] = json.loads(
            out_file.read_text(encoding="utf-8")
        )
        print(f"Loaded existing timing file ({len(timings_data)} surahs): {out_file}")
    else:
        timings_data = {}

    print(f"Loading MMS-300m forced alignment model on {device} ({dtype})...")
    alignment_model, alignment_tokenizer = load_alignment_model(device, dtype=dtype)

    started = time.time()
    processed_surahs = 0
    processed_verses = 0

    for idx, surah in enumerate(surahs, start=1):
        s_key = str(surah)
        if s_key in timings_data and not args.overwrite_surahs:
            print(f"[{idx}/{len(surahs)}] Surah {surah:03d}: already aligned, skipping (use --overwrite-surahs to redo).")
            continue

        s_start = time.time()
        print(f"[{idx}/{len(surahs)}] Surah {surah:03d}: fetching Quran.com v4 words & EveryAyah MP3s...")
        surah_words = fetch_quran_com_surah_words(surah)
        ayah_nums = sorted(surah_words.keys())
        audio_paths = download_surah_audio(
            args.folder, surah, ayah_nums, workers=args.download_workers
        )

        surah_timings: Dict[str, List[List[int]]] = {}
        for ayah in ayah_nums:
            segs = align_single_ayah(
                audio_path=audio_paths[ayah],
                words=surah_words[ayah],
                alignment_model=alignment_model,
                alignment_tokenizer=alignment_tokenizer,
                device=device,
                batch_size=args.batch_size,
                start_offset_ms=args.start_offset_ms,
            )
            surah_timings[str(ayah)] = segs
            processed_verses += 1

        timings_data[s_key] = surah_timings
        processed_surahs += 1

        # Save after every surah so long runs are 100% crash-safe & resumable
        out_file.write_text(
            json.dumps(timings_data, separators=(",", ":"), ensure_ascii=False),
            encoding="utf-8",
        )
        elapsed_s = time.time() - s_start
        print(
            f"  ✓ Surah {surah:03d} ({len(ayah_nums)} ayahs) aligned in {elapsed_s:.1f}s -> saved."
        )

    if not args.no_update_catalog:
        update_reciters_catalog(
            reciter_id=args.reciter_id,
            folder=args.folder,
            name=args.name,
            arabic_name=args.arabic_name,
            country=args.country,
        )

    total_elapsed = time.time() - started
    size_kb = out_file.stat().st_size / 1024 if out_file.exists() else 0.0
    print(
        f"\nCompleted: {processed_surahs} surahs ({processed_verses} ayahs) in {total_elapsed:.1f}s.\n"
        f"Output: {out_file} ({size_kb:.1f} KB, total {len(timings_data)} surahs stored)."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
