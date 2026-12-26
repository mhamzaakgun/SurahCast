/**
 * Builds the turbo-optimized Google Colab GPU (A100 / L4 / T4) notebook:
 *   scripts/Tilavet_Colab_T4_Aligner.ipynb
 *
 * Key optimizations (~8-10x faster than naive batch=1):
 *   1. Pre-romanizes all 6,236 ayahs ONCE (parallelized across CPU cores) and caches them
 *      across all 6 reciters (eliminates ~5 min/reciter of repeated uroman CPU bottleneck).
 *   2. Batched GPU inference (batch_size=32 on A100/L4, 16 on T4) with attention_mask
 *      and exact `_get_feat_extract_output_lengths` slicing.
 *   3. Background thread-pool prefetching & ffmpeg decoding of upcoming surahs while GPU runs.
 *   4. Automatic checkpoint/resume per surah so already-finished reciters (e.g. mp3q-225) are skipped.
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_IPYNB = path.join(__dirname, 'Tilavet_Colab_T4_Aligner.ipynb');

function mdCell(text) {
  return {
    cell_type: 'markdown',
    metadata: {},
    source: text.split('\n').map((line, i, arr) => (i < arr.length - 1 ? line + '\n' : line)),
  };
}

function codeCell(code) {
  return {
    cell_type: 'code',
    execution_count: null,
    metadata: {},
    outputs: [],
    source: code.split('\n').map((line, i, arr) => (i < arr.length - 1 ? line + '\n' : line)),
  };
}

const CELL_INTRO = `# Tilâvet — Cloud GPU Turbo Kelime Hizalama (Son 6 Hafız)

Bu defter, kalan son **6 hafızı** Google Colab **A100 / L4 / T4 GPU**'sunda **batched FP16/BF16 + paralel ön-indirme + tek seferlik önbellekli romanizasyon** ile **~8–10 kat daha hızlı** hizalar (~1–2 dk / hafız):

1. **Abdurrahman El Ussi (Al-Ossi)** (\`mp3q-225\`) — 114 Sure
2. **Islam Sobhi** (\`mp3q-253\`) — 109 Sure
3. **Hazza Al-Balushi** (\`mp3q-231\`) — 91 Sure
4. **Badr Al-Turki** (\`mp3q-254\`) — 114 Sure
5. **Noreen Muhammad Siddiq** (\`mp3q-138\`) — 114 Sure
6. **Ayman Rushdi Sowaid** (\`ea-ayman-sowaid\`) — 114 Sure (EveryAyah)

> **Not:** Checkpoint sistemi aktiftir — \`/content/tilavet_out/\` içinde daha önce tamamlanan hafızlar (örn. \`mp3q-225.json\`) otomatik atlanır, sıfırdan başlamaz.`;

const CELL_1_SETUP = `# @title 1. GPU Kontrolü ve Kütüphane Kurulumu
import subprocess, sys, torch

print("PyTorch:", torch.__version__, "| CUDA:", torch.cuda.is_available())
if torch.cuda.is_available():
    gpu_name = torch.cuda.get_device_name(0)
    vram_gb = torch.cuda.get_device_properties(0).total_memory / (1024**3)
    print(f"GPU: {gpu_name} ({vram_gb:.1f} GB VRAM)")
else:
    raise RuntimeError("GPU bulunamadı! Menüden: Çalışma Zamanı -> Çalışma zamanı türünü değiştir -> GPU seçin.")

subprocess.check_call([sys.executable, "-m", "pip", "-q", "install", "uroman", "transformers", "requests", "tqdm"])
print("Kurulum tamam!")`;

const CELL_2_CONFIG = `# @title 2. Hizalanacak Hafızları Seç ve Quran.com v4 Kelime Listesini İndir
import json, os, time
from concurrent.futures import ThreadPoolExecutor
import requests
from tqdm.auto import tqdm

RUN_MP3Q_225_ALOOSI   = True  # @param {type:"boolean"}
RUN_MP3Q_253_SOBHI    = True  # @param {type:"boolean"}
RUN_MP3Q_231_HAZZA    = True  # @param {type:"boolean"}
RUN_MP3Q_254_TURKI    = True  # @param {type:"boolean"}
RUN_MP3Q_138_NOREEN   = True  # @param {type:"boolean"}
RUN_EA_AYMAN_SOWAID   = True  # @param {type:"boolean"}
SAVE_TO_GOOGLE_DRIVE  = False # @param {type:"boolean"}

MP3Q_TARGETS = [
    {"id": "mp3q-225", "read_id": 225, "name": "Abdurrahman El Ussi (Al-Ossi)", "server": "https://cdn.mp3quran.net/audio/abdulrahman-oosi/r1/", "enabled": RUN_MP3Q_225_ALOOSI},
    {"id": "mp3q-253", "read_id": 253, "name": "Islam Sobhi",                   "server": "https://cdn.mp3quran.net/audio/islam-sobhi/r1/",      "enabled": RUN_MP3Q_253_SOBHI},
    {"id": "mp3q-231", "read_id": 231, "name": "Hazza Al-Balushi",              "server": "https://cdn.mp3quran.net/audio/hazza-balushi/r1/",    "enabled": RUN_MP3Q_231_HAZZA},
    {"id": "mp3q-254", "read_id": 254, "name": "Badr Al-Turki",                 "server": "https://cdn.mp3quran.net/audio/badr-turki/r1/",       "enabled": RUN_MP3Q_254_TURKI},
    {"id": "mp3q-138", "read_id": 138, "name": "Noreen Muhammad Siddiq",        "server": "https://cdn.mp3quran.net/audio/noreen-siddiq/r1/",    "enabled": RUN_MP3Q_138_NOREEN},
]

OUT_ROOT = "/content/tilavet_out"
if SAVE_TO_GOOGLE_DRIVE:
    from google.colab import drive
    drive.mount("/content/drive")
    OUT_ROOT = "/content/drive/MyDrive/tilavet_out"

os.makedirs(f"{OUT_ROOT}/mp3q-timings", exist_ok=True)
os.makedirs(f"{OUT_ROOT}/ea-timings", exist_ok=True)
os.makedirs("/content/cache", exist_ok=True)

WORDS_CACHE = "/content/cache/quran-v4-words.json"

def fetch_json(url, timeout=25, retries=3):
    for attempt in range(retries):
        try:
            r = requests.get(url, timeout=timeout)
            r.raise_for_status()
            return r.json()
        except Exception:
            if attempt == retries - 1:
                raise
            time.sleep(0.5 * (attempt + 1))

if os.path.exists(WORDS_CACHE):
    with open(WORDS_CACHE, "r", encoding="utf-8") as f:
        QURAN_WORDS = json.load(f)
    print(f"Önbellekten yüklendi: {len(QURAN_WORDS)} ayet.")
else:
    print("Quran.com API v4 kelime listesi indiriliyor (114 sure)...")
    QURAN_WORDS = {}
    def fetch_chapter_words(ch):
        out = {}
        page = 1
        while True:
            url = f"https://api.quran.com/api/v4/verses/by_chapter/{ch}?words=true&word_fields=text_uthmani&per_page=50&page={page}"
            data = fetch_json(url)
            for v in data["verses"]:
                words = [w["text_uthmani"] for w in sorted(v["words"], key=lambda x: x["position"]) if w.get("char_type_name") == "word"]
                out[v["verse_key"]] = words
            nxt = data.get("pagination", {}).get("next_page")
            if not nxt:
                break
            page = nxt
        return out

    with ThreadPoolExecutor(max_workers=12) as ex:
        for ch_map in tqdm(ex.map(fetch_chapter_words, range(1, 115)), total=114, desc="Quran.com v4"):
            QURAN_WORDS.update(ch_map)

    with open(WORDS_CACHE, "w", encoding="utf-8") as f:
        json.dump(QURAN_WORDS, f, ensure_ascii=False)
    print(f"Kaydedildi: {len(QURAN_WORDS)} ayet.")

SURAH_VERSE_COUNTS = {}
for vk in QURAN_WORDS:
    s, a = map(int, vk.split(":"))
    SURAH_VERSE_COUNTS[s] = max(SURAH_VERSE_COUNTS.get(s, 0), a)
assert len(QURAN_WORDS) == 6236 and SURAH_VERSE_COUNTS[36] == 83
print("Doğrulama OK: 114 sure, 6236 ayet, Yâsîn=83 ayet.")`;

const CELL_3_ENGINE = `# @title 3. Turbo Batched MMS-300m GPU Motoru + Tek Seferlik Önbellekli Romanizasyon
import re, subprocess, os
from concurrent.futures import ProcessPoolExecutor
import numpy as np
import torch
import torchaudio
from transformers import Wav2Vec2ForCTC, AutoTokenizer
import uroman as ur

DEVICE = "cuda"
MODEL_ID = "MahmoudAshraf/mms-300m-1130-forced-aligner"
SAMPLE_RATE = 16000

vram_gb = torch.cuda.get_device_properties(0).total_memory / (1024**3)
DTYPE = torch.bfloat16 if torch.cuda.is_bf16_supported() else torch.float16
BATCH_SIZE = 32 if vram_gb >= 22 else 16
MAX_BATCH_SECONDS = 32.0  # Bundan uzun nadir ayetler (örn. 2:282) tekil chunk'lanır

print(f"Model yükleniyor: {MODEL_ID} ({DTYPE}, BATCH_SIZE={BATCH_SIZE})...")
tokenizer = AutoTokenizer.from_pretrained(MODEL_ID)
model = Wav2Vec2ForCTC.from_pretrained(MODEL_ID, torch_dtype=DTYPE).to(DEVICE)
model.eval()
VOCAB = tokenizer.get_vocab()
BLANK_ID = VOCAB.get("<blank>", 0)
print(f"Model hazır! Vocab={len(VOCAB)} | Blank={BLANK_ID} | VRAM={vram_gb:.1f}GB")

AR_STRIP_RE = re.compile(r"[\\u06D6-\\u06ED\\u06DE\\u06E9\\u0600-\\u0605\\u06DD\\u0640]")
ROM_CACHE_PATH = "/content/cache/quran-v4-romanized.json"

_uroman_worker = None
def _romanize_chunk(items):
    global _uroman_worker
    if _uroman_worker is None:
        _uroman_worker = ur.Uroman()
    out = {}
    for vk, words in items:
        cleaned = [AR_STRIP_RE.sub("", w).strip() for w in words]
        joined = " ".join(cleaned)
        rom_line = _uroman_worker.romanize_string(joined, lcode="ara")
        rom_parts = rom_line.split()
        if len(rom_parts) != len(words):
            rom_parts = [_uroman_worker.romanize_string(w, lcode="ara") for w in cleaned]
        token_ids = []
        word_spans = []
        for idx, rp in enumerate(rom_parts):
            st = len(token_ids)
            for ch in rp.lower():
                tid = VOCAB.get(ch)
                if tid is not None and tid > 3:
                    token_ids.append(tid)
            word_spans.append([idx + 1, st, len(token_ids)])
        out[vk] = [token_ids, word_spans]
    return out

if os.path.exists(ROM_CACHE_PATH):
    with open(ROM_CACHE_PATH, "r", encoding="utf-8") as f:
        ROMANIZED_CACHE = json.load(f)
    print(f"Romanizasyon önbellekten yüklendi: {len(ROMANIZED_CACHE)} ayet (0 sn!).")
else:
    t0 = time.time()
    all_items = list(QURAN_WORDS.items())
    n_workers = max(1, min(os.cpu_count() or 2, 8))
    chunk_sz = max(1, (len(all_items) + n_workers - 1) // n_workers)
    chunks = [all_items[i:i + chunk_sz] for i in range(0, len(all_items), chunk_sz)]
    ROMANIZED_CACHE = {}
    print(f"6236 ayet TEK SEFERLİK romanize ediliyor ({n_workers} CPU çekirdeği)...")
    with ProcessPoolExecutor(max_workers=n_workers) as pex:
        for part in pex.map(_romanize_chunk, chunks):
            ROMANIZED_CACHE.update(part)
    with open(ROM_CACHE_PATH, "w", encoding="utf-8") as f:
        json.dump(ROMANIZED_CACHE, f)
    print(f"✓ 6236 ayet romanizasyonu bitti ve önbelleklendi ({time.time() - t0:.1f}s)!")

def decode_mp3_bytes_to_16k(mp3_bytes):
    proc = subprocess.run(
        ["ffmpeg", "-hide_banner", "-loglevel", "error", "-i", "pipe:0", "-f", "f32le", "-ac", "1", "-ar", str(SAMPLE_RATE), "pipe:1"],
        input=mp3_bytes,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        check=True,
    )
    return np.frombuffer(proc.stdout, dtype=np.float32).copy()

@torch.inference_mode()
def compute_emissions_single(waveform_np, chunk_sec=30.0):
    n = len(waveform_np)
    if n < 640:
        return None
    chunk_samples = int(chunk_sec * SAMPLE_RATE)
    if n <= chunk_samples:
        x = torch.from_numpy(waveform_np).unsqueeze(0).to(DEVICE, dtype=DTYPE)
        logits = model(x).logits[0].float()
        return torch.log_softmax(logits, dim=-1).cpu()
    parts = []
    for start in range(0, n, chunk_samples):
        seg = waveform_np[start:min(n, start + chunk_samples)]
        if len(seg) < 640:
            break
        x = torch.from_numpy(seg).unsqueeze(0).to(DEVICE, dtype=DTYPE)
        logits = model(x).logits[0].float()
        parts.append(torch.log_softmax(logits, dim=-1).cpu())
    return torch.cat(parts, dim=0)

@torch.inference_mode()
def compute_emissions_batched(waveforms):
    """Benzer uzunluktaki ayetleri gruplayıp GPU'da paralel (batch_size=32) işler."""
    n_total = len(waveforms)
    results = [None] * n_total
    max_samples = int(MAX_BATCH_SECONDS * SAMPLE_RATE)

    short_indices = []
    for i, w in enumerate(waveforms):
        if w is None or len(w) < 640:
            continue
        if len(w) > max_samples:
            results[i] = compute_emissions_single(w)
        else:
            short_indices.append(i)

    # Uzunluğa göre sırala + toplam ses süresini sınırla (büyük ayetlerde sıfır GPU OOM!)
    short_indices.sort(key=lambda i: len(waveforms[i]))
    max_batch_samples = int((360.0 if vram_gb >= 22 else 140.0) * SAMPLE_RATE)

    pos = 0
    while pos < len(short_indices):
        batch_idx = []
        max_len = 0
        while pos < len(short_indices) and len(batch_idx) < BATCH_SIZE:
            cand = short_indices[pos]
            cand_len = len(waveforms[cand])
            new_max = max(max_len, cand_len)
            if batch_idx and new_max * (len(batch_idx) + 1) > max_batch_samples:
                break
            batch_idx.append(cand)
            max_len = new_max
            pos += 1

        lengths = [len(waveforms[i]) for i in batch_idx]
        x = torch.zeros((len(batch_idx), max_len), dtype=torch.float32)
        attn = torch.zeros((len(batch_idx), max_len), dtype=torch.long)
        for j, i in enumerate(batch_idx):
            L = lengths[j]
            x[j, :L] = torch.from_numpy(waveforms[i])
            attn[j, :L] = 1

        x_gpu = x.to(DEVICE, dtype=DTYPE, non_blocking=True)
        attn_gpu = attn.to(DEVICE, non_blocking=True)
        logits = model(x_gpu, attention_mask=attn_gpu).logits.float()
        log_probs = torch.log_softmax(logits, dim=-1).cpu()
        del x_gpu, attn_gpu, logits

        out_lens = model._get_feat_extract_output_lengths(torch.tensor(lengths)).tolist()
        for j, i in enumerate(batch_idx):
            valid_t = max(1, min(log_probs.shape[1], int(out_lens[j])))
            results[i] = log_probs[j, :valid_t]

    return results

def align_emissions_with_tokens(log_probs, token_ids, word_spans, num_words, duration_ms, offset_ms=0):
    if log_probs is None or not token_ids or log_probs.shape[0] < len(token_ids) + 2:
        step = max(20, duration_ms // max(1, num_words))
        return [[i + 1, offset_ms + i * step, offset_ms + min(duration_ms, (i + 1) * step)] for i in range(num_words)]

    T = log_probs.shape[0]
    targets = torch.tensor([token_ids], dtype=torch.int32)
    aligned, _ = torchaudio.functional.forced_align(log_probs.unsqueeze(0), targets, blank=BLANK_ID)
    spans_merged = torchaudio.functional.merge_tokens(
        aligned[0], torch.ones_like(aligned[0], dtype=torch.float32), blank=BLANK_ID
    )
    frame_to_ms = duration_ms / max(1, T)

    segments = []
    if len(spans_merged) == len(token_ids):
        for wpos, st_i, en_i in word_spans:
            if en_i > st_i:
                s_ms = int(round(spans_merged[st_i].start * frame_to_ms))
                e_ms = max(s_ms + 30, int(round(spans_merged[en_i - 1].end * frame_to_ms)))
                segments.append([wpos, offset_ms + s_ms, offset_ms + min(duration_ms, e_ms)])
            else:
                prev_end = segments[-1][2] if segments else offset_ms
                segments.append([wpos, prev_end, prev_end + 40])
    else:
        ratio = len(spans_merged) / max(1, len(token_ids))
        for wpos, st_i, en_i in word_spans:
            a = min(len(spans_merged) - 1, int(st_i * ratio))
            b = min(len(spans_merged) - 1, max(a, int((en_i - 1) * ratio)))
            s_ms = int(round(spans_merged[a].start * frame_to_ms))
            e_ms = max(s_ms + 30, int(round(spans_merged[b].end * frame_to_ms)))
            segments.append([wpos, offset_ms + s_ms, offset_ms + min(duration_ms, e_ms)])

    for i in range(1, len(segments)):
        if segments[i][1] < segments[i - 1][1]:
            segments[i][1] = segments[i - 1][2]
        if segments[i][2] <= segments[i][1]:
            segments[i][2] = segments[i][1] + 30
    return segments

print("Turbo GPU motoru hazır!")`;

const CELL_4_RUN = `# @title 4. Kalan Hafızları Turbo Hizala, Doğrula ve ZIP İndir
import zipfile
from concurrent.futures import ThreadPoolExecutor

SESSION = requests.Session()
adapter = requests.adapters.HTTPAdapter(pool_connections=32, pool_maxsize=32)
SESSION.mount("https://", adapter)

def download_bytes(url, timeout=40, retries=3):
    for attempt in range(retries):
        try:
            r = SESSION.get(url, timeout=timeout)
            if r.status_code == 404:
                return None
            r.raise_for_status()
            return r.content
        except Exception:
            if attempt == retries - 1:
                raise
            time.sleep(0.5 * (attempt + 1))

def prepare_mp3q_surah(server, read_id, s):
    """Arka planda surah MP3 + ayat_timing indirip ffmpeg ile 16kHz PCM'e çözer."""
    mp3_bytes = download_bytes(f"{server}{s:03d}.mp3")
    if not mp3_bytes:
        return (s, None, [])
    wav = decode_mp3_bytes_to_16k(mp3_bytes)
    try:
        at_raw = fetch_json(f"https://mp3quran.net/api/v3/ayat_timing?surah={s}&read={read_id}")
        ayat_rows = sorted([x for x in at_raw if int(x.get("ayah", 0)) >= 1], key=lambda x: int(x["ayah"]))
    except Exception:
        ayat_rows = []
    return (s, wav, ayat_rows)

def align_mp3q_reciter(target):
    rec_id = target["id"]
    read_id = target["read_id"]
    server = target["server"]
    out_path = f"{OUT_ROOT}/mp3q-timings/{rec_id}.json"

    result = {}
    if os.path.exists(out_path):
        with open(out_path, "r", encoding="utf-8") as f:
            result = json.load(f)

    soar_list = fetch_json(f"https://mp3quran.net/api/v3/ayat_timing/soar?read={read_id}")
    surah_ids = sorted(int(x["id"]) for x in soar_list if 1 <= int(x["id"]) <= 114)
    todo = [s for s in surah_ids if not (str(s) in result and len(result[str(s)]) == SURAH_VERSE_COUNTS[s])]

    if not todo:
        print(f"✓ {rec_id} ({target['name']}) zaten 100% hazır ({len(result)} sure) — atlandı!")
        return

    t0 = time.time()
    print(f"\\n=== {rec_id} | {target['name']} (kalan {len(todo)}/{len(surah_ids)} sure) ===")

    # Arka planda 4 sure önceden indir + decode et; GPU hiç beklemesin!
    with ThreadPoolExecutor(max_workers=4) as ex:
        futures = {s: ex.submit(prepare_mp3q_surah, server, read_id, s) for s in todo[:4]}
        next_submit = 4

        for idx, s in enumerate(tqdm(todo, desc=rec_id)):
            _, wav, ayat_rows = futures.pop(s).result()
            if next_submit < len(todo):
                ns = todo[next_submit]
                futures[ns] = ex.submit(prepare_mp3q_surah, server, read_id, ns)
                next_submit += 1

            if wav is None:
                continue

            s_key = str(s)
            expected_verses = SURAH_VERSE_COUNTS[s]
            total_ms = int(round(len(wav) * 1000.0 / SAMPLE_RATE))

            if len(ayat_rows) == expected_verses:
                # Tüm ayet dilimlerini topla -> tek batched GPU çağrısında hesapla!
                slices = []
                meta = []
                for a_idx, row in enumerate(ayat_rows):
                    from_ms = max(0, int(row["start_time"]))
                    to_ms = min(total_ms, int(row["end_time"]))
                    if to_ms <= from_ms:
                        to_ms = min(total_ms, from_ms + 500)
                    pad_l = min(100, from_ms)
                    pad_r = min(100, total_ms - to_ms)
                    s_idx = int((from_ms - pad_l) * SAMPLE_RATE / 1000)
                    e_idx = int((to_ms + pad_r) * SAMPLE_RATE / 1000)
                    slices.append(wav[s_idx:e_idx])
                    meta.append((a_idx + 1, from_ms, to_ms, pad_l, max(50, (to_ms + pad_r) - (from_ms - pad_l))))

                emissions_list = compute_emissions_batched(slices)
                surah_entries = []
                for (a_num, from_ms, to_ms, pad_l, slice_dur_ms), lp in zip(meta, emissions_list):
                    vk = f"{s}:{a_num}"
                    tok_ids, w_spans = ROMANIZED_CACHE[vk]
                    raw_segs = align_emissions_with_tokens(lp, tok_ids, w_spans, len(QURAN_WORDS[vk]), slice_dur_ms, offset_ms=0)
                    ayah_dur = max(50, to_ms - from_ms)
                    rel_segs = []
                    for wp, st, en in raw_segs:
                        rs = max(0, min(ayah_dur - 20, st - pad_l))
                        re_ = max(rs + 20, min(ayah_dur, en - pad_l))
                        rel_segs.append([wp, rs, re_])
                    surah_entries.append([from_ms, to_ms, rel_segs])
                result[s_key] = surah_entries
            else:
                # Farklı rivayet ayet sayımı (örn. Noreen Ed-Dûrî) -> RAM dostu 12-ayet pencereli hizalama!
                # (2 saatlik Bakara'yı tek seferde forced_align yapmak ~95GB RAM ister; 12 ayetlik pencere <50MB!)
                WIN_VERSES = 12
                surah_entries = []
                n_at = len(ayat_rows)
                prev_end_ms = int(ayat_rows[0]["start_time"]) if n_at > 0 else 0
                prev_end_ms = max(0, prev_end_ms - 150)

                for w_start_a in range(1, expected_verses + 1, WIN_VERSES):
                    w_end_a = min(expected_verses, w_start_a + WIN_VERSES - 1)
                    if n_at > 0:
                        at_lo = max(0, min(n_at - 1, int((w_start_a - 1) * n_at / expected_verses) - 1))
                        at_hi = max(at_lo, min(n_at - 1, int(w_end_a * n_at / expected_verses) + 1))
                        win_from_ms = max(0, min(prev_end_ms, int(ayat_rows[at_lo]["start_time"])) - 1500)
                        win_to_ms = total_ms if w_end_a == expected_verses else min(total_ms, int(ayat_rows[at_hi]["end_time"]) + 4000)
                    else:
                        win_from_ms = max(0, int((w_start_a - 1) / expected_verses * total_ms) - 3000)
                        win_to_ms = total_ms if w_end_a == expected_verses else min(total_ms, int(w_end_a / expected_verses * total_ms) + 5000)

                    if w_start_a > 1:
                        win_from_ms = max(win_from_ms, max(0, prev_end_ms - 600))
                    if win_to_ms <= win_from_ms + 500:
                        win_to_ms = min(total_ms, win_from_ms + 10000)

                    all_toks = []
                    all_spans = []
                    verse_word_ranges = []
                    w_global = 0
                    for a_num in range(w_start_a, w_end_a + 1):
                        vk = f"{s}:{a_num}"
                        toks, spans = ROMANIZED_CACHE[vk]
                        base_tok = len(all_toks)
                        all_toks.extend(toks)
                        v_start_w = w_global
                        for _, st_i, en_i in spans:
                            w_global += 1
                            all_spans.append([w_global, base_tok + st_i, base_tok + en_i])
                        verse_word_ranges.append((a_num, v_start_w, w_global))

                    s_idx = int(win_from_ms * SAMPLE_RATE / 1000)
                    e_idx = int(win_to_ms * SAMPLE_RATE / 1000)
                    sub_wav = wav[s_idx:e_idx]
                    sub_dur_ms = max(100, win_to_ms - win_from_ms)

                    lp = compute_emissions_single(sub_wav, chunk_sec=30.0)
                    abs_segs = align_emissions_with_tokens(lp, all_toks, all_spans, w_global, sub_dur_ms, offset_ms=win_from_ms)

                    for a_num, w_st, w_en in verse_word_ranges:
                        v_segs = abs_segs[w_st:w_en]
                        v_from = max(prev_end_ms, v_segs[0][1]) if surah_entries else v_segs[0][1]
                        v_to = max(v_from + 50, v_segs[-1][2])
                        rel_segs = [[i + 1, max(0, seg[1] - v_from), max(20, seg[2] - v_from)] for i, seg in enumerate(v_segs)]
                        surah_entries.append([v_from, v_to, rel_segs])
                        prev_end_ms = v_to

                result[s_key] = surah_entries

            if (idx + 1) % 10 == 0 or idx == len(todo) - 1:
                with open(out_path, "w", encoding="utf-8") as f:
                    json.dump(result, f, separators=(",", ":"))

    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(result, f, separators=(",", ":"))
    s36_ok = len(result.get("36", [])) == 83
    print(f"✓ {rec_id} BİTTİ ({time.time()-t0:.0f}s): {len(result)} sure | Yâsîn 83/83={s36_ok} | {os.path.getsize(out_path)//1024} KB")

def align_ayman_sowaid_everyayah():
    rec_id = "ea-ayman-sowaid"
    folder = "Ayman_Sowaid_64kbps"
    out_path = f"{OUT_ROOT}/ea-timings/{rec_id}.json"

    result = {}
    if os.path.exists(out_path):
        with open(out_path, "r", encoding="utf-8") as f:
            result = json.load(f)

    todo = [s for s in range(1, 115) if not (str(s) in result and len(result[str(s)]) == SURAH_VERSE_COUNTS[s])]
    if not todo:
        print(f"✓ {rec_id} zaten 100% hazır ({len(result)} sure) — atlandı!")
        return

    t0 = time.time()
    print(f"\\n=== {rec_id} | Ayman Rushdi Sowaid (kalan {len(todo)}/114 sure) ===")

    def fetch_and_decode_ayah(url):
        b = download_bytes(url)
        return decode_mp3_bytes_to_16k(b) if b else None

    for idx, s in enumerate(tqdm(todo, desc=rec_id)):
        s_key = str(s)
        v_count = SURAH_VERSE_COUNTS[s]
        urls = [f"https://everyayah.com/data/{folder}/{s:03d}{a:03d}.mp3" for a in range(1, v_count + 1)]
        with ThreadPoolExecutor(max_workers=24) as ex:
            wavs = list(ex.map(fetch_and_decode_ayah, urls))

        emissions_list = compute_emissions_batched(wavs)
        surah_map = {}
        for a_idx, (wav, lp) in enumerate(zip(wavs, emissions_list)):
            a_num = a_idx + 1
            if wav is None:
                continue
            vk = f"{s}:{a_num}"
            dur_ms = max(50, int(round(len(wav) * 1000.0 / SAMPLE_RATE)))
            tok_ids, w_spans = ROMANIZED_CACHE[vk]
            surah_map[str(a_num)] = align_emissions_with_tokens(lp, tok_ids, w_spans, len(QURAN_WORDS[vk]), dur_ms, offset_ms=0)

        result[s_key] = surah_map
        if (idx + 1) % 10 == 0 or idx == len(todo) - 1:
            with open(out_path, "w", encoding="utf-8") as f:
                json.dump(result, f, separators=(",", ":"))

    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(result, f, separators=(",", ":"))
    print(f"✓ {rec_id} BİTTİ ({time.time()-t0:.0f}s): {len(result)} sure | Yâsîn={len(result.get('36', {}))}/83 | {os.path.getsize(out_path)//1024} KB")

for t in MP3Q_TARGETS:
    if t["enabled"]:
        align_mp3q_reciter(t)

if RUN_EA_AYMAN_SOWAID:
    align_ayman_sowaid_everyayah()

ZIP_PATH = "/content/tilavet-6-reciters-timings.zip"
with zipfile.ZipFile(ZIP_PATH, "w", zipfile.ZIP_DEFLATED) as zf:
    for sub in ["mp3q-timings", "ea-timings"]:
        sub_dir = os.path.join(OUT_ROOT, sub)
        for fn in sorted(os.listdir(sub_dir)):
            if fn.endswith(".json"):
                zf.write(os.path.join(sub_dir, fn), arcname=f"{sub}/{fn}")

print(f"\\n🎉 HAZIR! ZIP boyutu: {os.path.getsize(ZIP_PATH) / (1024*1024):.2f} MB -> {ZIP_PATH}")
try:
    from google.colab import files
    files.download(ZIP_PATH)
except Exception as e:
    print("Sol panelden /content/tilavet-6-reciters-timings.zip dosyasını indirebilirsiniz:", e)`;

const notebook = {
  nbformat: 4,
  nbformat_minor: 0,
  metadata: {
    colab: {
      provenance: [],
      gpuType: 'T4',
    },
    kernelspec: {
      name: 'python3',
      display_name: 'Python 3',
    },
    language_info: {
      name: 'python',
    },
    accelerator: 'GPU',
  },
  cells: [
    mdCell(CELL_INTRO),
    codeCell(CELL_1_SETUP),
    codeCell(CELL_2_CONFIG),
    codeCell(CELL_3_ENGINE),
    codeCell(CELL_4_RUN),
  ],
};

await fs.writeFile(OUT_IPYNB, JSON.stringify(notebook, null, 2) + '\n', 'utf8');
console.log(`Generated Turbo Colab GPU notebook: ${OUT_IPYNB}`);
