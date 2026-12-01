# GIF latihan, video angle, dan video tutorial

Tanggal: 29 November 2026.

Setiap latihan katalog bisa punya:

- **1 GIF** dari angle utama. Muncul di katalog, riwayat workout, dan detail.
- **3 video loop** (MP4 tanpa suara) dari angle **utama**, **atas**, dan
  **samping**. Hanya muncul di detail.
- **1 link video tutorial YouTube**. Hanya muncul di detail.

Semua perubahan bersifat tambahan untuk daftar katalog dan riwayat, jadi app
versi lama tetap berjalan.

Status (29 November 2026):

- Migrasi `0042_exercise_media_videos` sudah diterapkan di database Neon.
- GIF lama sudah dihapus. Saat ini belum ada latihan yang punya GIF atau video.
  File baru akan di-upload per latihan.
- `flat_dumbbell_bench_press` ("Flat Bench Press (Dumbbell)") sudah punya video
  tutorial YouTube.
- Endpoint detail dan field baru baru aktif setelah backend di-deploy.

## Di mana dipakai

| Halaman di app | Endpoint | Field |
|---|---|---|
| Katalog latihan | `GET /api/v1/catalog/exercises` | `primaryMediaUrl` (GIF) |
| Detail latihan | `GET /api/v1/catalog/exercises/{mode}/{id}` (baru) | `primaryMediaUrl`, `videos`, `tutorialVideoUrl` |
| Riwayat workout | `GET /api/v1/workouts`, `GET /api/v1/workouts/{id}`, respons 201 `POST /api/v1/workouts` | `exerciseSnapshot[].primaryMediaUrl` (GIF) |

Daftar katalog dan riwayat sengaja hanya mengirim GIF. Video hanya ada di
endpoint detail.

## Daftar katalog

Setiap item mendapat `primaryMediaUrl`, berisi URL GIF atau `null` kalau latihan
belum punya GIF.

```json
{
  "id": "flat_dumbbell_bench_press",
  "mode": "gym",
  "enLabel": "Flat Bench Press (Dumbbell)",
  "primaryMediaUrl": "https://<storage-endpoint>/muslectics-assets/exercises/gym/flat_dumbbell_bench_press/gif-1a2b3c4d.gif"
}
```

## Detail latihan (endpoint baru)

`GET /api/v1/catalog/exercises/{mode}/{id}`, publik tanpa login, sama seperti
daftar katalog. `mode` adalah `gym` atau `calisthenics`, dan wajib ada karena
beberapa id (misalnya `plank`) ada di kedua mode. Endpoint ini tidak menerima
query parameter.

```json
{
  "catalogVersion": "40",
  "exercise": {
    "id": "flat_dumbbell_bench_press",
    "mode": "gym",
    "active": true,
    "idLabel": "Flat Bench Press (Dumbbell)",
    "enLabel": "Flat Bench Press (Dumbbell)",
    "defaultSets": 3,
    "defaultReps": 10,
    "trackingType": "repetitions",
    "defaultDurationSeconds": null,
    "muscleTargets": { "version": "1", "primary": ["chest"], "secondary": ["shoulders", "triceps"] },
    "requirements": [["dumbbell", "bench"]],
    "primaryMediaUrl": "https://<storage-endpoint>/…/gif-1a2b3c4d.gif",
    "videos": {
      "main": "https://<storage-endpoint>/…/video-main-5e6f7a8b.mp4",
      "top": "https://<storage-endpoint>/…/video-top-9c0d1e2f.mp4",
      "side": "https://<storage-endpoint>/…/video-side-3a4b5c6d.mp4"
    },
    "tutorialVideoUrl": "https://www.youtube.com/watch?v=VmB1G1K7v94"
  }
}
```

Nilai `catalogVersion`, `defaultSets`, `defaultReps`, dan hash di nama file pada
contoh di atas hanya ilustrasi. Field selain media sama dengan item di daftar
katalog.

- `videos` selalu ada dengan tiga key `main`, `top`, dan `side`. Setiap nilainya
  URL MP4 atau `null` kalau video angle itu belum di-upload. Sembunyikan pilihan
  angle yang `null`.
- `tutorialVideoUrl` selalu berformat `https://www.youtube.com/watch?v=<id>`, atau
  `null`. Putar dengan player YouTube resmi (misalnya `youtube_player_flutter`)
  atau buka di aplikasi YouTube. Jangan unduh videonya.
- `active: false` berarti latihan sudah disembunyikan dari katalog, tetapi tetap
  bisa dibuka dari riwayat lama.
- Error:
  - `404 EXERCISE_NOT_FOUND`: id tidak ada untuk mode itu.
  - `400 VALIDATION_ERROR`: `mode` atau `id` tidak valid, atau ada query parameter.

## Riwayat workout

Setiap latihan di `exerciseSnapshot` mendapat `primaryMediaUrl` (GIF).

- Nilainya diambil dari katalog **saat dibaca**, bukan disimpan di snapshot. GIF
  yang baru ditambahkan atau diganti langsung terlihat di riwayat lama.
- Latihan custom buatan user selalu `null`.
- Sesi lari tidak punya latihan, jadi `exerciseSnapshot` tetap `[]`.
- Retry `POST /workouts` dengan `Idempotency-Key` yang sama mengembalikan respons
  saat pertama kali disimpan, termasuk `primaryMediaUrl` pada waktu itu. Respons
  dari sebelum fitur ini tidak punya field ini, jadi tangani nilai kosong.

## Menampilkan GIF

- Tampilkan dengan widget gambar biasa yang mendukung GIF animasi.
- Simpan di cache lokal, misalnya dengan `cached_network_image`.
- Gunakan placeholder ketika `primaryMediaUrl` bernilai `null`.

## Memutar video angle

- Format: MP4 (H.264), tanpa suara, maksimal 10 MB per file.
- Putar otomatis, **berulang (loop)**, dan **tanpa suara**. Contohnya dengan
  `video_player`: `setLooping(true)` dan `setVolume(0)`.
- Storage mendukung byte-range (HTTP 206), jadi video bisa langsung diputar dari
  URL tanpa diunduh penuh dulu.
- Pertimbangkan hanya memutar satu angle pada satu waktu, misalnya dengan tab
  Utama / Atas / Samping, agar hemat kuota dan baterai.

## Cache

- URL file tidak pernah ditimpa: file baru selalu mendapat URL baru, dan server
  mengirim `Cache-Control: public, max-age=31536000, immutable`. GIF dan video
  boleh disimpan di cache lokal tanpa batas waktu.
- Menambah atau mengganti GIF dan video menaikkan `catalogVersion`. Kalau app
  menyimpan katalog di cache, ambil ulang ketika versinya berubah.
