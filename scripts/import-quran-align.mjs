#!/usr/bin/env node
/**
 * import-quran-align.mjs
 *
 * Imports verified open-source word-by-word alignments for EveryAyah reciters
 * from Quran Word Timings (https://github.com/muslimappuz/quran-word-timings, CC BY 4.0),
 * deterministically remaps Tanzil Simple word indices to exact 1-based Quran.com API v4
 * Uthmani word positions (resolving all 363 tokenization differences such as يا قوم -> يَـٰقَوْمِ),
 * verifies HTTP 200 audio availability on EveryAyah & MP3Quran CDNs,
 * outputs compact static JSON files to `public/data/ea-timings/{reciterId}.json`,
 * and curates `public/data/reciters.json` to an elite, studio-clean roster sorted by popularity.
 *
 * Attribution (CC BY 4.0):
 *   Timing data derived from "Quran Word Timings (github.com/muslimappuz/quran-word-timings)".
 *
 * Usage:
 *   node scripts/import-quran-align.mjs
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PUBLIC_DATA = path.join(ROOT, 'public', 'data');
const EA_TIMINGS_DIR = path.join(PUBLIC_DATA, 'ea-timings');
const MP3Q_TIMINGS_DIR = path.join(PUBLIC_DATA, 'mp3q-timings');
const RECITERS_OUT = path.join(PUBLIC_DATA, 'reciters.json');
const SURAH_36_FILE = path.join(PUBLIC_DATA, 'surah-36.json');

const MUSLIMAPPUZ_BASE = 'https://raw.githubusercontent.com/muslimappuz/quran-word-timings/main';
const QURAN_COM_V4 = 'https://api.quran.com/api/v4';
const EVERYAYAH_BASE = 'https://everyayah.com/data';

const HTTP_TIMEOUT_MS = 20000;
const HEAD_TIMEOUT_MS = 8000;
const MERGE_ADJACENT_GAP_MS = 350;

// Standalone Quranic pause / waqf / rub-el-hizb / sajdah marks skipped during word counting
const PAUSE_MARK_RE = /^[\u06D6-\u06ED\u06DE\u06E9]+$/;

// ============================================================================
// ELITE CURATED RECITER CATALOG (45 Studio-Clean, Beloved Reciters)
// Ordered strictly by global popularity within clean tiers (all word-sync first!)
// ============================================================================

/**
 * EveryAyah reciters to upgrade to `word-sync` with exact verified alignment files.
 * `muslimappuzId` matches `data/{muslimappuzId}.json.gz` AND its exact `everyayah_folder`.
 */
const UPGRADE_EA_RECITERS = [
  {
    id: 'qdc-97',
    rank: 1,
    name: 'Yasser Al-Dosari',
    arabicName: 'ياسر الدوسري',
    everyAyahFolder: 'Yasser_Ad-Dussary_128kbps',
    muslimappuzId: 'Yasser_Ad-Dussary_128kbps',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'MMS Hassas Kelime Takipli (128kbps)',
    featured: true,
  },
  {
    id: 'ea-maher-almuaiqly',
    rank: 3,
    name: 'Maher Al-Muaiqly',
    arabicName: 'ماهر المعيقلي',
    everyAyahFolder: 'MaherAlMuaiqly128kbps',
    muslimappuzId: 'MaherAlMuaiqly128kbps',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Mescid-i Haram · Kelime Takipli (EveryAyah)',
    featured: true,
  },
  {
    id: 'ea-saad-alghamdi',
    rank: 4,
    name: 'Saad Al-Ghamdi',
    arabicName: 'سعد الغامدي',
    everyAyahFolder: 'Ghamadi_40kbps',
    muslimappuzId: 'Ghamadi_40kbps',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Stüdyo · Kelime Takipli (EveryAyah)',
    featured: true,
  },
  {
    id: 'ea-nasser-alqatami',
    rank: 5,
    name: 'Nasser Al-Qatami',
    arabicName: 'ناصر القطامي',
    everyAyahFolder: 'Nasser_Alqatami_128kbps',
    muslimappuzId: 'Nasser_Alqatami_128kbps',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Canlı Mescid · Kelime Takipli (EveryAyah)',
    featured: true,
  },
  {
    id: 'ea-fares-abbad',
    rank: 13,
    name: 'Fares Abbad',
    arabicName: 'فارس عباد',
    everyAyahFolder: 'Fares_Abbad_64kbps',
    muslimappuzId: 'Fares_Abbad_64kbps',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Yemen',
    recordingNote: 'Stüdyo · Kelime Takipli (EveryAyah)',
    featured: true,
  },
  {
    id: 'ea-ahmed-alajmy',
    rank: 14,
    name: 'Ahmed Al-Ajmy',
    arabicName: 'أحمد بن علي العجمي',
    everyAyahFolder: 'Ahmed_ibn_Ali_al-Ajamy_128kbps_ketaballah.net',
    muslimappuzId: 'Ahmed_ibn_Ali_al-Ajamy_128kbps_ketaballah.net',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Stüdyo · Kelime Takipli (EveryAyah)',
    featured: true,
  },
  {
    id: 'ea-ali-alhudhaify',
    rank: 15,
    name: 'Ali Al-Hudhaify',
    arabicName: 'علي بن عبد الرحمن الحذيفي',
    everyAyahFolder: 'Hudhaify_128kbps',
    muslimappuzId: 'Hudhaify_128kbps',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Mescid-i Nebevî · Kelime Takipli (EveryAyah)',
    featured: true,
  },
  {
    id: 'ea-muhammad-ayyub',
    rank: 16,
    name: 'Muhammad Ayyub',
    arabicName: 'محمد أيوب',
    everyAyahFolder: 'Muhammad_Ayyoub_128kbps',
    muslimappuzId: 'Muhammad_Ayyoub_128kbps',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Mescid-i Nebevî · Kelime Takipli (EveryAyah)',
    featured: true,
  },
  {
    id: 'ea-ali-jaber',
    rank: 17,
    name: 'Ali Jaber',
    arabicName: 'علي جابر',
    everyAyahFolder: 'Ali_Jaber_64kbps',
    muslimappuzId: 'Ali_Jaber_64kbps',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Mescid-i Haram · Kelime Takipli (EveryAyah)',
    featured: true,
  },
  {
    id: 'ea-abdullah-aljuhany',
    rank: 18,
    name: 'Abdullah Awad Al-Juhany',
    arabicName: 'عبد الله عواد الجهني',
    everyAyahFolder: 'Abdullaah_3awwaad_Al-Juhaynee_128kbps',
    muslimappuzId: 'Abdullaah_3awwaad_Al-Juhaynee_128kbps',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Mescid-i Haram · Kelime Takipli (EveryAyah)',
    featured: true,
  },
  {
    id: 'ea-salah-albudair',
    rank: 19,
    name: 'Salah Al-Budair',
    arabicName: 'صلاح البدير',
    everyAyahFolder: 'Salah_Al_Budair_128kbps',
    muslimappuzId: 'Salah_Al_Budair_128kbps',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Mescid-i Nebevî · Kelime Takipli (EveryAyah)',
    featured: true,
  },
  {
    id: 'ea-abdullah-basfar',
    rank: 22,
    name: 'Abdullah Basfar',
    arabicName: 'عبد الله بصفر',
    everyAyahFolder: 'Abdullah_Basfar_192kbps',
    muslimappuzId: 'Abdullah_Basfar_192kbps',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Stüdyo · Kelime Takipli (EveryAyah)',
    featured: false,
  },
  {
    id: 'ea-muhammad-jibril',
    rank: 23,
    name: 'Muhammad Jibril',
    arabicName: 'محمد جبريل',
    everyAyahFolder: 'Muhammad_Jibreel_128kbps',
    muslimappuzId: 'Muhammad_Jibreel_128kbps',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Mısır',
    recordingNote: 'Stüdyo · Kelime Takipli (EveryAyah)',
    featured: false,
  },
  {
    id: 'ea-khalid-alqahtani',
    rank: 24,
    name: 'Khalid Al-Qahtani',
    arabicName: 'خالد القحطاني',
    everyAyahFolder: 'Khaalid_Abdullaah_al-Qahtaanee_192kbps',
    muslimappuzId: 'Khaalid_Abdullaah_al-Qahtaanee_192kbps',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Stüdyo · Kelime Takipli (EveryAyah)',
    featured: false,
  },
  {
    id: 'ea-salah-bukhatir',
    rank: 25,
    name: 'Salah Bukhatir',
    arabicName: 'صلاح بو خاطر',
    everyAyahFolder: 'Salaah_AbdulRahman_Bukhatir_128kbps',
    muslimappuzId: 'Salaah_AbdulRahman_Bukhatir_128kbps',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'BAE',
    recordingNote: 'Stüdyo · Kelime Takipli (EveryAyah)',
    featured: false,
  },
  {
    id: 'ea-aziz-alili',
    rank: 26,
    name: 'Aziz Alili',
    arabicName: 'عزيز عليلي',
    everyAyahFolder: 'aziz_alili_128kbps',
    muslimappuzId: 'aziz_alili_128kbps',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Bosna-Hersek',
    recordingNote: 'Balkan Stüdyo · Kelime Takipli (EveryAyah)',
    featured: true,
  },
  {
    id: 'ea-muhammad-altablawi',
    rank: 27,
    name: 'Muhammad Al-Tablawi',
    arabicName: 'محمد محمود الطبلاوي',
    everyAyahFolder: 'Mohammad_al_Tablaway_128kbps',
    muslimappuzId: 'Mohammad_al_Tablaway_128kbps',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Mısır',
    recordingNote: 'Klasik Stüdyo · Kelime Takipli (EveryAyah)',
    featured: false,
  },
  {
    id: 'ea-minshawi-mujawwad',
    rank: 29,
    name: 'Mohamed Siddiq Al-Minshawi (Mujawwad)',
    arabicName: 'محمد صديق المنشاوي - مجود',
    everyAyahFolder: 'Minshawy_Mujawwad_192kbps',
    muslimappuzId: 'Minshawy_Mujawwad_192kbps',
    style: 'Mujawwad',
    riwayah: 'Hafs',
    country: 'Mısır',
    recordingNote: 'Mücevved · Kelime Takipli (EveryAyah)',
    featured: false,
  },
  {
    id: 'ea-husary-mujawwad',
    rank: 30,
    name: 'Mahmoud Khalil Al-Husary (Mujawwad)',
    arabicName: 'محمود خليل الحصري - مجود',
    everyAyahFolder: 'Husary_128kbps_Mujawwad',
    muslimappuzId: 'Husary_128kbps_Mujawwad',
    style: 'Mujawwad',
    riwayah: 'Hafs',
    country: 'Mısır',
    recordingNote: 'Mücevved · Kelime Takipli (EveryAyah)',
    featured: false,
  },
];

/**
 * QDC native word-sync reciters (official QuranCDN timestamps).
 */
const QDC_RECITERS = [
  {
    id: 'qdc-7',
    rank: 2,
    name: 'Mishary Rashid Alafasy',
    arabicName: 'مشاري راشد العفاسي',
    qdcId: 7,
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Kuveyt',
    recordingNote: 'Stüdyo · Kelime Takipli',
    featured: true,
  },
  {
    id: 'qdc-6',
    rank: 6,
    name: 'Mahmoud Khalil Al-Husary',
    arabicName: 'محمود خليل الحصري',
    qdcId: 6,
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Mısır',
    recordingNote: 'Klasik Stüdyo · Kelime Takipli',
    featured: true,
  },
  {
    id: 'qdc-9',
    rank: 7,
    name: 'Mohamed Siddiq Al-Minshawi',
    arabicName: 'محمد صديق المنشاوي',
    qdcId: 9,
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Mısır',
    recordingNote: 'Klasik Stüdyo · Kelime Takipli',
    featured: true,
  },
  {
    id: 'qdc-2',
    rank: 8,
    name: 'Abdul Basit Abdus Samad',
    arabicName: 'عبد الباسط عبد الصمد',
    qdcId: 2,
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Mısır',
    recordingNote: 'Klasik Stüdyo · Kelime Takipli',
    featured: true,
  },
  {
    id: 'qdc-3',
    rank: 9,
    name: 'Abdur-Rahman as-Sudais',
    arabicName: 'عبد الرحمن السديس',
    qdcId: 3,
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Mescid-i Haram · Kelime Takipli',
    featured: true,
  },
  {
    id: 'qdc-10',
    rank: 10,
    name: 'Saud ash-Shuraim',
    arabicName: 'سعود الشريم',
    qdcId: 10,
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Mescid-i Haram · Kelime Takipli',
    featured: true,
  },
  {
    id: 'qdc-170',
    rank: 11,
    name: 'Khalid Al-Jalil',
    arabicName: 'خالد الجليل',
    qdcId: 170,
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Canlı Mescid · Kelime Takipli',
    featured: true,
  },
  {
    id: 'qdc-4',
    rank: 12,
    name: 'Abu Bakr al-Shatri',
    arabicName: 'أبو بكر الشاطري',
    qdcId: 4,
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Stüdyo · Kelime Takipli',
    featured: true,
  },
  {
    id: 'qdc-5',
    rank: 20,
    name: 'Hani Ar-Rifai',
    arabicName: 'هاني الرفاعي',
    qdcId: 5,
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Stüdyo · Kelime Takipli',
    featured: true,
  },
  {
    id: 'qdc-161',
    rank: 21,
    name: 'Khalifa Al-Tunaiji',
    arabicName: 'خليفة الطنيجي',
    qdcId: 161,
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'BAE',
    recordingNote: 'Stüdyo · Kelime Takipli',
    featured: true,
  },
  {
    id: 'qdc-1',
    rank: 28,
    name: 'Abdul Basit Abdus Samad (Mujawwad)',
    arabicName: 'عبد الباسط عبد الصمد - مجود',
    qdcId: 1,
    style: 'Mujawwad',
    riwayah: 'Hafs',
    country: 'Mısır',
    recordingNote: 'Mücevved · Kelime Takipli',
    featured: true,
  },
  {
    id: 'qdc-12',
    rank: 31,
    name: 'Mahmoud Khalil Al-Husary (Muallim)',
    arabicName: 'محمود خليل الحصري - معلم',
    qdcId: 12,
    style: 'Muallim',
    riwayah: 'Hafs',
    country: 'Mısır',
    recordingNote: 'Talim (Muallim) · Kelime Takipli',
    featured: false,
  },
  {
    id: 'qdc-168',
    rank: 32,
    name: 'Mohamed Siddiq Al-Minshawi (Muallim)',
    arabicName: 'محمد صديق المنشاوي - معلم',
    qdcId: 168,
    style: 'Muallim',
    riwayah: 'Hafs',
    country: 'Mısır',
    recordingNote: 'Talim (Çocuk Tekrarlı) · Kelime Takipli',
    featured: false,
  },
];

/**
 * Clean studio EveryAyah reciter awaiting custom CTC forced alignment via scripts/align-reciter.py
 */
const REMAINING_EA_RECITERS = [
  {
    id: 'ea-ayman-sowaid',
    rank: 33,
    name: 'Ayman Rushdi Sowaid',
    arabicName: 'أيمن رشدي سويد',
    everyAyahFolder: 'Ayman_Sowaid_64kbps',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suriye',
    recordingNote: 'Tecvid Üstadı · Ayet Takipli',
    featured: false,
  },
];

/**
 * Top beloved crisp-audio Surah-Stream reciters (mp3quran.net CDN).
 * Includes modern icons + crisp non-Arab studio reciters (Alijon Qori, Raad Al-Kurdi, Noreen).
 */
const SURAH_STREAM_RECITERS = [
  {
    id: 'mp3q-253',
    rank: 34,
    name: 'Islam Sobhi',
    arabicName: 'إسلام صبحي',
    mp3QuranServer: 'https://cdn.mp3quran.net/audio/islam-sobhi/r1/',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Mısır',
    recordingNote: 'Modern Tilavet · Sure Akışı (109 Sure)',
    featured: true,
  },
  {
    id: 'mp3q-225',
    rank: 35,
    name: 'Abdurrahman El Ussi (Al-Ossi)',
    arabicName: 'عبد الرحمن العوسي',
    mp3QuranServer: 'https://cdn.mp3quran.net/audio/abdulrahman-oosi/r1/',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Duygusal Tilavet · Sure Akışı',
    featured: true,
  },
  {
    id: 'mp3q-231',
    rank: 36,
    name: 'Hazza Al-Balushi',
    arabicName: 'هزاع البلوشي',
    mp3QuranServer: 'https://cdn.mp3quran.net/audio/hazza-balushi/r1/',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Umman',
    recordingNote: 'Modern Tilavet · Sure Akışı (91 Sure)',
    featured: true,
  },
  {
    id: 'mp3q-221',
    rank: 37,
    name: 'Raad Al-Kurdi',
    arabicName: 'رعد محمد الكردي',
    mp3QuranServer: 'https://cdn.mp3quran.net/audio/raad-kurdi/r1/',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Irak',
    recordingNote: 'Modern Tilavet · Sure Akışı',
    featured: true,
  },
  {
    id: 'mp3q-12',
    rank: 38,
    name: 'Idris Abkar',
    arabicName: 'إدريس أبكر',
    mp3QuranServer: 'https://cdn.mp3quran.net/audio/idrees-abkar/r1/',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Yemen',
    recordingNote: 'Canlı Mescid · Sure Akışı',
    featured: true,
  },
  {
    id: 'mp3q-217',
    rank: 39,
    name: 'Bandar Baleela',
    arabicName: 'بندر بليله',
    mp3QuranServer: 'https://cdn.mp3quran.net/audio/bandar-baleela/r1/',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Mescid-i Haram · Sure Akışı',
    featured: true,
  },
  {
    id: 'mp3q-138',
    rank: 40,
    name: 'Noreen Muhammad Siddiq',
    arabicName: 'نورين محمد صديق',
    mp3QuranServer: 'https://cdn.mp3quran.net/audio/noreen-siddiq/r1/',
    style: 'Murattal',
    riwayah: 'Ad-Duri',
    country: 'Sudan',
    recordingNote: 'Ed-Dûrî Rivayeti · Sure Akışı',
    featured: true,
  },
  {
    id: 'mp3q-219',
    rank: 41,
    name: 'Wadih Al-Yamani',
    arabicName: 'وديع اليمني',
    mp3QuranServer: 'https://cdn.mp3quran.net/audio/wadee-yamani/r1/',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Yemen',
    recordingNote: 'Modern Tilavet · Sure Akışı',
    featured: true,
  },
  {
    id: 'mp3q-245',
    rank: 42,
    name: 'Mansour Al-Salmi',
    arabicName: 'منصور السالمي',
    mp3QuranServer: 'https://cdn.mp3quran.net/audio/mansour-salimi/r1/',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Modern Tilavet · Sure Akışı',
    featured: true,
  },
  {
    id: 'mp3q-259',
    rank: 43,
    name: 'Ahmad Al-Nufais',
    arabicName: 'أحمد النفيس',
    mp3QuranServer: 'https://cdn.mp3quran.net/audio/ahmad-nufais/r1/',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Kuveyt',
    recordingNote: 'Modern Tilavet · Sure Akışı',
    featured: true,
  },
  {
    id: 'mp3q-107',
    rank: 44,
    name: 'Muhammad Al-Luhaidan',
    arabicName: 'محمد اللحيدان',
    mp3QuranServer: 'https://cdn.mp3quran.net/audio/muhammad-luhaidan/r1/',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Canlı Mescid · Sure Akışı',
    featured: true,
  },
  {
    id: 'mp3q-254',
    rank: 45,
    name: 'Badr Al-Turki',
    arabicName: 'بدر التركي',
    mp3QuranServer: 'https://cdn.mp3quran.net/audio/badr-turki/r1/',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Suudi Arabistan',
    recordingNote: 'Mescid-i Haram · Sure Akışı',
    featured: true,
  },
  {
    id: 'mp3q-21196',
    rank: 46,
    name: 'Alijon Qori',
    arabicName: 'عليجان قارئ',
    mp3QuranServer: 'https://cdn.mp3quran.net/audio/alijon-hamdan/r1/',
    style: 'Murattal',
    riwayah: 'Hafs',
    country: 'Özbekistan',
    recordingNote: 'Özbek Stüdyo · Sure Akışı',
    featured: true,
  },
];

// ============================================================================
// HTTP & CONCURRENCY HELPERS
// ============================================================================

async function fetchJson(url, timeoutMs = HTTP_TIMEOUT_MS, retries = 2) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return await res.json();
    } catch (err) {
      lastErr = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
      }
    }
  }
  throw lastErr;
}

async function fetchGzipJson(url, timeoutMs = 45000, retries = 2) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      const buf = Buffer.from(await res.arrayBuffer());
      return JSON.parse(zlib.gunzipSync(buf).toString('utf8'));
    } catch (err) {
      lastErr = err;
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
      }
    }
  }
  throw lastErr;
}

async function headOk(url) {
  try {
    const res = await fetch(url, {
      method: 'HEAD',
      redirect: 'follow',
      signal: AbortSignal.timeout(HEAD_TIMEOUT_MS),
    });
    if (res.ok) return true;
    if (res.status === 405 || res.status === 403) {
      const rangeRes = await fetch(url, {
        method: 'GET',
        headers: { Range: 'bytes=0-0' },
        redirect: 'follow',
        signal: AbortSignal.timeout(HEAD_TIMEOUT_MS),
      });
      return rangeRes.ok || rangeRes.status === 206;
    }
    return false;
  } catch {
    return false;
  }
}

async function mapWithConcurrency(items, limit, worker) {
  const results = new Array(items.length);
  let nextIdx = 0;
  async function run() {
    while (true) {
      const idx = nextIdx++;
      if (idx >= items.length) break;
      results[idx] = await worker(items[idx], idx);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => run()));
  return results;
}

// ============================================================================
// EXACT WORD ALIGNMENT: TANZIL SIMPLE -> QURAN.COM API V4 UTHMANI (ALL 6,236 VERSES)
// ============================================================================

function arabicSkeleton(word) {
  return word
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u06DE\u06E9\u0640\u0610-\u061A\u06DF-\u06E8\u06EA-\u06ED]/g, '')
    .replace(/[أإآٱٲٳٵ]/g, 'ا')
    .replace(/[ىئ]/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ة/g, 'ه')
    .replace(/ء/g, '')
    .replace(/ا/g, '')
    .replace(/\s+/g, '')
    .trim();
}

function editDistance(a, b) {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const prev = new Array(n + 1);
  const curr = new Array(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= n; j++) prev[j] = curr[j];
  }
  return prev[n];
}

/**
 * Fetches exact Quran.com API v4 word lists for all 114 surahs so word positions
 * match `loadSurahBundle()` 100.00% (including edge cases like 37:130 إِلْ يَاسِينَ).
 */
async function fetchQuranComAllWords() {
  console.log('Fetching exact Quran.com API v4 Uthmani word lists (114 surahs)...');
  const chapters = Array.from({ length: 114 }, (_, i) => i + 1);
  const wordMap = new Map(); // verseKey -> string[] (length = exact word count)

  await mapWithConcurrency(chapters, 8, async (ch) => {
    let page = 1;
    while (true) {
      const url = `${QURAN_COM_V4}/verses/by_chapter/${ch}?words=true&word_fields=text_uthmani&per_page=50&page=${page}`;
      const data = await fetchJson(url, 20000, 3);
      for (const v of data.verses) {
        const words = v.words
          .filter((w) => w.char_type_name === 'word')
          .sort((a, b) => a.position - b.position)
          .map((w) => w.text_uthmani);
        wordMap.set(v.verse_key, words);
      }
      if (!data.pagination?.next_page) break;
      page = data.pagination.next_page;
    }
  });

  console.log(`Loaded Quran.com v4 words for ${wordMap.size} verses.`);
  return wordMap;
}

/**
 * Builds deterministic mapping for every verse:
 *   verseKey -> { qCount: number, qLengths: number[], tanzilToQ: number[][] }
 * where `tanzilToQ[tIdx]` is the ordered array of 1-based Quran.com word positions.
 */
function buildTanzilToQuranComMapping(tanzilChapters, quranComWordMap) {
  const mapping = new Map();
  let exactCount = 0;
  let alignedDiff = 0;
  let maxCost = 0;

  const MOVES = [
    [1, 1, 0],
    [2, 1, 0.1],
    [1, 2, 0.1],
    [3, 1, 0.3],
    [1, 3, 0.3],
  ];

  for (const [verseKey, qWords] of quranComWordMap.entries()) {
    const [sNum, aNum] = verseKey.split(':').map(Number);
    const tText = tanzilChapters[sNum - 1]?.[aNum - 1];
    if (!tText) {
      throw new Error(`Missing Tanzil text for ${verseKey}`);
    }
    const tTokens = tText
      .trim()
      .split(/\s+/)
      .filter((t) => t.length > 0 && !PAUSE_MARK_RE.test(t));

    const M = tTokens.length;
    const N = qWords.length;
    const qLengths = qWords.map((w) => Math.max(1, arabicSkeleton(w).length));

    if (M === N) {
      exactCount++;
      mapping.set(verseKey, {
        qCount: N,
        qLengths,
        tanzilToQ: Array.from({ length: M }, (_, i) => [i + 1]),
      });
      continue;
    }

    const tSk = tTokens.map(arabicSkeleton);
    const qSk = qWords.map(arabicSkeleton);

    const INF = 1e9;
    const dp = Array.from({ length: M + 1 }, () => new Array(N + 1).fill(INF));
    const back = Array.from({ length: M + 1 }, () => new Array(N + 1).fill(null));
    dp[0][0] = 0;

    for (let i = 0; i <= M; i++) {
      for (let j = 0; j <= N; j++) {
        if (dp[i][j] === INF) continue;
        for (const [di, dj, pen] of MOVES) {
          if (i + di <= M && j + dj <= N) {
            const tComb = tSk.slice(i, i + di).join('');
            const qComb = qSk.slice(j, j + dj).join('');
            const cost = editDistance(tComb, qComb) + pen;
            if (dp[i][j] + cost < dp[i + di][j + dj]) {
              dp[i + di][j + dj] = dp[i][j] + cost;
              back[i + di][j + dj] = [i, j];
            }
          }
        }
      }
    }

    if (dp[M][N] >= INF / 2) {
      throw new Error(`DP alignment failed for ${verseKey} (M=${M}, N=${N})`);
    }
    if (dp[M][N] > maxCost) maxCost = dp[M][N];
    alignedDiff++;

    // Reconstruct path
    const pairs = [];
    let ci = M;
    let cj = N;
    while (ci > 0 || cj > 0) {
      const [pi, pj] = back[ci][cj];
      pairs.push([pi, ci, pj, cj]);
      ci = pi;
      cj = pj;
    }
    pairs.reverse();

    const tanzilToQ = Array.from({ length: M }, () => []);
    for (const [ti0, ti1, qj0, qj1] of pairs) {
      const qPositions = [];
      for (let q = qj0; q < qj1; q++) qPositions.push(q + 1);
      for (let t = ti0; t < ti1; t++) {
        tanzilToQ[t] = qPositions;
      }
    }

    mapping.set(verseKey, { qCount: N, qLengths, tanzilToQ });
  }

  console.log(
    `Word mapping built: ${mapping.size} verses (${exactCount} exact 1:1, ${alignedDiff} DP-remapped, maxCost=${maxCost.toFixed(2)}).`
  );
  return mapping;
}

/**
 * Converts one verse's flat muslimappuz segment array `[w0, w1, s, e, ...]`
 * into compact `[wordPosition1Based, startMs, endMs][]` aligned to Quran.com API v4.
 */
function convertVerseSegments(rawFlat, verseMap) {
  if (!Array.isArray(rawFlat) || rawFlat.length < 4) return [];
  const { qCount, qLengths, tanzilToQ } = verseMap;
  const emitted = [];

  for (let i = 0; i + 3 < rawFlat.length; i += 4) {
    const w0 = rawFlat[i];
    const w1 = rawFlat[i + 1];
    const startMs = Math.max(0, Math.round(rawFlat[i + 2]));
    const endMs = Math.max(startMs + 20, Math.round(rawFlat[i + 3]));

    if (w0 < 0 || w1 <= w0) continue;

    // Collect ordered unique 1-based Quran.com positions covered by [w0, w1)
    const qPositions = [];
    const seen = new Set();
    for (let t = w0; t < w1; t++) {
      const mapped = tanzilToQ[t];
      if (!mapped) continue;
      for (const pos of mapped) {
        if (pos >= 1 && pos <= qCount && !seen.has(pos)) {
          seen.add(pos);
          qPositions.push(pos);
        }
      }
    }

    if (qPositions.length === 0) continue;

    if (qPositions.length === 1) {
      emitted.push([qPositions[0], startMs, endMs]);
    } else {
      // Proportional split by Arabic skeleton character length
      const totalLen = qPositions.reduce((sum, p) => sum + (qLengths[p - 1] || 1), 0);
      const totalDur = Math.max(20, endMs - startMs);
      let cursor = startMs;
      for (let k = 0; k < qPositions.length; k++) {
        const pos = qPositions[k];
        const share =
          k === qPositions.length - 1
            ? endMs - cursor
            : Math.max(20, Math.round((totalDur * (qLengths[pos - 1] || 1)) / totalLen));
        const segEnd = k === qPositions.length - 1 ? Math.max(cursor + 20, endMs) : cursor + share;
        emitted.push([pos, cursor, segEnd]);
        cursor = segEnd;
      }
    }
  }

  // Coalesce adjacent segments that map to the SAME Quran.com word (e.g., يا + قوم -> يَـٰقَوْمِ)
  // while keeping breath repeats intact (only merge when gap <= MERGE_ADJACENT_GAP_MS).
  const merged = [];
  for (const seg of emitted) {
    const prev = merged[merged.length - 1];
    if (prev && prev[0] === seg[0] && seg[1] - prev[2] <= MERGE_ADJACENT_GAP_MS) {
      prev[2] = Math.max(prev[2], seg[2]);
    } else {
      merged.push([seg[0], seg[1], seg[2]]);
    }
  }

  return merged;
}

// ============================================================================
// MAIN PIPELINE
// ============================================================================

async function main() {
  const startedAt = Date.now();
  const catalogOnly = process.argv.includes('--catalog-only');
  await fs.mkdir(EA_TIMINGS_DIR, { recursive: true });

  // 1. Load existing reciters.json so we preserve verified `availableSurahs` for partial mp3quran reciters
  const existingReciters = JSON.parse(await fs.readFile(RECITERS_OUT, 'utf8'));
  const existingById = new Map(existingReciters.map((r) => [r.id, r]));

  const upgradedReports = [];

  if (!catalogOnly) {
    // 2. Load local surah-36.json for strict end-to-end verification
    const surah36 = JSON.parse(await fs.readFile(SURAH_36_FILE, 'utf8'));
    const surah36WordCounts = new Map(surah36.verses.map((v) => [v.verseNumber, v.words.length]));

    // 3. Fetch Tanzil text, muslimappuz catalog, and Quran.com v4 exact word lists in parallel
    const [tanzilChapters, muslimappuzCatalog, quranComWordMap] = await Promise.all([
      fetchJson(`${MUSLIMAPPUZ_BASE}/text/quran-simple-tanzil.json`, 30000),
      fetchJson(`${MUSLIMAPPUZ_BASE}/reciters.json`, 30000),
      fetchQuranComAllWords(),
    ]);

    // Sanity-check surah-36.json against live Quran.com v4
    for (const v of surah36.verses) {
      const liveWords = quranComWordMap.get(v.verseKey);
      if (!liveWords || liveWords.length !== v.words.length) {
        throw new Error(
          `surah-36.json mismatch on ${v.verseKey}: local=${v.words.length} live=${liveWords?.length}`
        );
      }
    }
    console.log('Verified surah-36.json matches Quran.com v4 word counts 83/83.');

    // 4. Build deterministic 6,236-verse word-index mapping
    const wordMapping = buildTanzilToQuranComMapping(tanzilChapters, quranComWordMap);
    const muslimById = new Map(muslimappuzCatalog.map((m) => [m.id, m]));

    // 5. Process all elite EveryAyah reciters with concurrency 4
    console.log(`\nImporting & verifying ${UPGRADE_EA_RECITERS.length} EveryAyah word-sync reciters...`);

    await mapWithConcurrency(UPGRADE_EA_RECITERS, 4, async (rec) => {
      const meta = muslimById.get(rec.muslimappuzId);
      if (!meta) {
        throw new Error(`muslimappuz reciter not found: ${rec.muslimappuzId}`);
      }
      if (meta.everyayah_folder !== rec.everyAyahFolder) {
        throw new Error(
          `Folder mismatch for ${rec.id}: expected ${rec.everyAyahFolder}, got ${meta.everyayah_folder}`
        );
      }

      // Verify exact EveryAyah HTTP 200 on Fatiha 1:1, Ya-Sin 36:1, and Ya-Sin 36:83
      const probeUrls = [
        `${EVERYAYAH_BASE}/${rec.everyAyahFolder}/001001.mp3`,
        `${EVERYAYAH_BASE}/${rec.everyAyahFolder}/036001.mp3`,
        `${EVERYAYAH_BASE}/${rec.everyAyahFolder}/036083.mp3`,
      ];
      const probeResults = await Promise.all(probeUrls.map((u) => headOk(u)));
      if (!probeResults.every(Boolean)) {
        throw new Error(`EveryAyah HTTP 200 probe failed for ${rec.id} (${rec.everyAyahFolder})`);
      }

      // Download and gunzip alignment data
      const rawData = await fetchGzipJson(`${MUSLIMAPPUZ_BASE}/${meta.file}`);

      // Identify any surahs aligned against full-surah audio (`~s`) rather than per-ayah EveryAyah MP3s.
      // We exclude those single surahs (at most 1/114) so 100% of stored timings match the exact EveryAyah MP3!
      const fullSurahSet = new Set(rawData['~s'] ? Object.keys(rawData['~s']).map(Number) : []);

      const outObj = {};
      let surahsIncluded = 0;
      let versesIncluded = 0;
      let segmentsTotal = 0;

      for (let s = 1; s <= 114; s++) {
        if (fullSurahSet.has(s)) continue;
        const surahOut = {};
        let a = 1;
        while (true) {
          const key = `${s}:${a}`;
          const verseMap = wordMapping.get(key);
          if (!verseMap) break;
          const rawSegs = rawData[key];
          if (rawSegs) {
            const converted = convertVerseSegments(rawSegs, verseMap);
            if (converted.length > 0) {
              // Strict bounds assertion
              for (const [wp, st, en] of converted) {
                if (wp < 1 || wp > verseMap.qCount || st < 0 || en < st) {
                  throw new Error(`Invalid segment in ${rec.id} ${key}: [${wp},${st},${en}]`);
                }
              }
              surahOut[String(a)] = converted;
              versesIncluded++;
              segmentsTotal += converted.length;
            }
          }
          a++;
        }
        if (Object.keys(surahOut).length > 0) {
          outObj[String(s)] = surahOut;
          surahsIncluded++;
        }
      }

      // Strict Surah 36 verification against public/data/surah-36.json
      const s36 = outObj['36'];
      if (!s36 || Object.keys(s36).length !== 83) {
        throw new Error(`${rec.id}: Surah 36 incomplete (${s36 ? Object.keys(s36).length : 0}/83)`);
      }
      let s36ExactMaxWord = 0;
      for (let a = 1; a <= 83; a++) {
        const segs = s36[String(a)];
        const expectedWords = surah36WordCounts.get(a);
        const maxPos = Math.max(...segs.map((x) => x[0]));
        const minPos = Math.min(...segs.map((x) => x[0]));
        if (minPos === 1 && maxPos === expectedWords) {
          s36ExactMaxWord++;
        } else {
          throw new Error(
            `${rec.id} 36:${a} word bounds mismatch: min=${minPos} max=${maxPos} expected=${expectedWords}`
          );
        }
      }

      const outPath = path.join(EA_TIMINGS_DIR, `${rec.id}.json`);
      const jsonStr = JSON.stringify(outObj);
      await fs.writeFile(outPath, jsonStr, 'utf8');
      const rawKB = Math.round(Buffer.byteLength(jsonStr, 'utf8') / 1024);
      const gzKB = Math.round(zlib.gzipSync(jsonStr).length / 1024);

      upgradedReports.push({
        id: rec.id,
        name: rec.name,
        folder: rec.everyAyahFolder,
        surahs: surahsIncluded,
        excludedFullSurahs: [...fullSurahSet],
        verses: versesIncluded,
        segments: segmentsTotal,
        s36Exact: `${s36ExactMaxWord}/83`,
        rawKB,
        gzKB,
      });
      console.log(
        `  ✓ ${rec.id.padEnd(24)} | ${String(surahsIncluded).padStart(3)}/114 surahs | s36=${s36ExactMaxWord}/83 | ${rawKB} KB (${gzKB} KB gz)` +
          (fullSurahSet.size ? ` [skipped ~s: ${[...fullSurahSet].join(',')}]` : '')
      );
    });

    // 6. Clean up any stale files in ea-timings/ not in our upgraded set
    const expectedFiles = new Set(UPGRADE_EA_RECITERS.map((r) => `${r.id}.json`));
    const existingTimingFiles = await fs.readdir(EA_TIMINGS_DIR);
    for (const file of existingTimingFiles) {
      if (file.endsWith('.json') && !expectedFiles.has(file)) {
        await fs.unlink(path.join(EA_TIMINGS_DIR, file));
      }
    }
  } else {
    console.log('--catalog-only: reusing verified local ea-timings/*.json files.');
  }

  // 7. Verify HTTP 200 for remaining EveryAyah and curated Surah-Stream reciters
  console.log('\nVerifying audio availability for remaining EveryAyah & Surah-Stream reciters...');
  for (const rec of REMAINING_EA_RECITERS) {
    const ok = await headOk(`${EVERYAYAH_BASE}/${rec.everyAyahFolder}/036001.mp3`);
    if (!ok) throw new Error(`HTTP check failed for ${rec.id}`);
    console.log(`  ✓ ${rec.id} (${rec.everyAyahFolder})`);
  }

  // Fetch mp3quran.net v3 catalog to ensure exact `availableSurahs` for partial reciters (e.g. Islam Sobhi, Hazza)
  const mp3qApi = await fetchJson('https://www.mp3quran.net/api/v3/reciters?language=eng', 20000);
  const mp3qById = new Map(mp3qApi.reciters.map((r) => [String(r.id), r]));

  const verifiedSurahStream = [];
  for (const rec of SURAH_STREAM_RECITERS) {
    const ok = await headOk(`${rec.mp3QuranServer}036.mp3`);
    if (!ok) throw new Error(`HTTP check failed for ${rec.id} (${rec.mp3QuranServer}036.mp3)`);

    const prev = existingById.get(rec.id);
    let availableSurahs = prev?.availableSurahs ?? null;
    const numericId = rec.id.replace('mp3q-', '');
    const apiRec = mp3qById.get(numericId);
    if (apiRec?.moshaf?.[0]) {
      const m = apiRec.moshaf[0];
      if (m.surah_total < 114 && m.surah_list) {
        availableSurahs = m.surah_list
          .split(',')
          .map((n) => Number(n.trim()))
          .filter((n) => Number.isFinite(n) && n >= 1 && n <= 114)
          .sort((a, b) => a - b);
      } else if (m.surah_total === 114) {
        availableSurahs = null;
      }
    }

    verifiedSurahStream.push({ ...rec, availableSurahs });
    console.log(
      `  ✓ ${rec.id.padEnd(12)} | ${rec.name} (${availableSurahs ? `${availableSurahs.length} surahs` : '114 surahs'})`
    );
  }

  // Detect any locally aligned timing JSONs in ea-timings/ and mp3q-timings/
  const existingEaFiles = new Set(await fs.readdir(EA_TIMINGS_DIR).catch(() => []));
  const existingMp3qFiles = new Set(await fs.readdir(MP3Q_TIMINGS_DIR).catch(() => []));

  // 8. Assemble final curated, popularity-sorted reciters.json
  const combined = [
    ...QDC_RECITERS.map((r) => ({
      rank: r.rank,
      entry: {
        id: r.id,
        name: r.name,
        arabicName: r.arabicName,
        mode: 'word-sync',
        qdcId: r.qdcId,
        everyAyahFolder: null,
        eaTimingFile: null,
        mp3QuranServer: null,
        surahTimingFile: null,
        availableSurahs: null,
        style: r.style,
        riwayah: r.riwayah,
        country: r.country,
        recordingNote: r.recordingNote,
        featured: r.featured,
      },
    })),
    ...UPGRADE_EA_RECITERS.map((r) => ({
      rank: r.rank,
      entry: {
        id: r.id,
        name: r.name,
        arabicName: r.arabicName,
        mode: 'word-sync',
        qdcId: null,
        everyAyahFolder: r.everyAyahFolder,
        eaTimingFile: `./data/ea-timings/${r.id}.json`,
        mp3QuranServer: null,
        surahTimingFile: null,
        availableSurahs: null,
        style: r.style,
        riwayah: r.riwayah,
        country: r.country,
        recordingNote: r.recordingNote,
        featured: r.featured,
      },
    })),
    ...REMAINING_EA_RECITERS.map((r) => {
      const hasEaTiming = existingEaFiles.has(`${r.id}.json`);
      return {
        rank: r.rank,
        entry: {
          id: r.id,
          name: r.name,
          arabicName: r.arabicName,
          mode: hasEaTiming ? 'word-sync' : 'ayah-sync',
          qdcId: null,
          everyAyahFolder: r.everyAyahFolder,
          eaTimingFile: hasEaTiming ? `./data/ea-timings/${r.id}.json` : null,
          mp3QuranServer: null,
          surahTimingFile: null,
          availableSurahs: null,
          style: r.style,
          riwayah: r.riwayah,
          country: r.country,
          recordingNote: hasEaTiming
            ? r.recordingNote.replace(/Ayet Takipli/g, 'Kelime Takipli')
            : r.recordingNote,
          featured: r.featured,
        },
      };
    }),
    ...verifiedSurahStream.map((r) => {
      const hasSurahTiming = existingMp3qFiles.has(`${r.id}.json`);
      return {
        rank: r.rank,
        entry: {
          id: r.id,
          name: r.name,
          arabicName: r.arabicName,
          mode: hasSurahTiming ? 'word-sync' : 'surah-stream',
          qdcId: null,
          everyAyahFolder: null,
          eaTimingFile: null,
          mp3QuranServer: r.mp3QuranServer,
          surahTimingFile: hasSurahTiming ? `./data/mp3q-timings/${r.id}.json` : null,
          availableSurahs: r.availableSurahs,
          style: r.style,
          riwayah: r.riwayah,
          country: r.country,
          recordingNote: hasSurahTiming
            ? r.recordingNote.replace(/Sure Akışı/g, 'Kelime Takipli')
            : r.recordingNote,
          featured: r.featured,
        },
      };
    }),
  ];

  // Keep word-sync reciters ranked cleanly ahead of any remaining non-word-sync ones
  combined.sort((a, b) => {
    const modeWeight = (m) => (m === 'word-sync' ? 0 : m === 'ayah-sync' ? 1 : 2);
    const mw = modeWeight(a.entry.mode) - modeWeight(b.entry.mode);
    return mw !== 0 ? mw : a.rank - b.rank;
  });
  const finalCatalog = combined.map((c) => c.entry);

  await fs.writeFile(RECITERS_OUT, JSON.stringify(finalCatalog, null, 2) + '\n', 'utf8');

  const totalRawMB = (upgradedReports.reduce((s, r) => s + r.rawKB, 0) / 1024).toFixed(2);
  const totalGzMB = (upgradedReports.reduce((s, r) => s + r.gzKB, 0) / 1024).toFixed(2);
  const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(1);

  const mp3qTimedCount = finalCatalog.filter((r) => Boolean(r.surahTimingFile)).length;
  console.log('\n============================================================');
  console.log(`DONE in ${elapsedSec}s!`);
  console.log(`Total curated reciters: ${finalCatalog.length}`);
  console.log(
    `  word-sync    : ${finalCatalog.filter((r) => r.mode === 'word-sync').length} (${QDC_RECITERS.length} QDC + ${finalCatalog.filter((r) => Boolean(r.eaTimingFile)).length} EveryAyah + ${mp3qTimedCount} MP3Quran)`
  );
  console.log(`  ayah-sync    : ${finalCatalog.filter((r) => r.mode === 'ayah-sync').length}`);
  console.log(`  surah-stream : ${finalCatalog.filter((r) => r.mode === 'surah-stream').length}`);
  console.log(`EA timing files: ${upgradedReports.length} files, ${totalRawMB} MB raw (${totalGzMB} MB gzipped)`);
  console.log('============================================================');
}

main().catch((err) => {
  console.error('IMPORT FAILED:', err);
  process.exit(1);
});
