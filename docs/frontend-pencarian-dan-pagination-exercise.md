# Pencarian dan pagination katalog exercise

Panduan untuk frontend/mobile memakai pencarian `q` dan pagination di
`GET /api/v1/catalog/exercises`. Endpoint ini publik (tanpa login).

## Status

- Sudah ada di backend: pagination (commit `54f90c8`) dan pencarian `q`
  (commit `c114b8c`). Aktif di production setelah backend di-deploy.
- Kontrak bersifat aditif. Request lama tanpa `q`, `limit`, dan `cursor` tetap
  menerima seluruh daftar seperti sebelumnya; satu-satunya tambahan di respons
  adalah field `nextCursor` (selalu `null` untuk request seperti itu).
- Spesifikasi lengkap: `docs/openapi.yaml` (`/catalog/exercises`).

## Ringkasan parameter

| Parameter | Nilai | Keterangan |
|---|---|---|
| `q` | 1–120 karakter, harus berisi huruf/angka | Pencarian kata di nama exercise. Opsional. |
| `limit` | bilangan bulat 1–100 | Ukuran halaman. Opsional; tanpa `limit` dan `cursor` semua hasil dikirim. |
| `cursor` | string dari `nextCursor` | Halaman berikutnya. Tanpa `limit`, ukuran halaman default 15. |
| `mode`, `equipment`, `equipmentIds`, `bodyPart`, `muscle`, `muscles`, `muscleRole` | seperti sebelumnya | Filter lama tetap berlaku. |

Semua parameter digabung dengan AND. Urutan hasil selalu `mode` lalu `id`
(`calisthenics` sebelum `gym`), tanpa peringkat relevansi. Setiap parameter
hanya boleh dikirim sekali; parameter yang tidak dikenal ditolak `400`.

Bentuk respons:

```json
{
  "catalogVersion": "86",
  "exercises": [ /* ExerciseCatalogItem */ ],
  "nextCursor": null
}
```

Contoh satu item (`GET /catalog/exercises?q=single%20arm%20row&limit=1`):

```json
{
  "id": "landmine_single_arm_row",
  "mode": "gym",
  "idLabel": "Landmine Single-Arm Row (Barbel)",
  "enLabel": "Landmine Single-Arm Row (Barbell)",
  "shortLabel": "Landmine Row (Barbell)",
  "defaultSets": 3,
  "defaultReps": 10,
  "trackingType": "repetitions",
  "defaultDurationSeconds": null,
  "muscleTargets": { "version": "1", "primary": ["upperBack", "lats"], "secondary": ["biceps", "shoulders"] },
  "requirements": [["barbell", "landmine"]],
  "primaryMediaUrl": null,
  "family": { "id": "landmine_row", "label": "Landmine Row" }
}
```

## Pencarian `q`

Aturan pencocokan:

- Yang dicari: `enLabel`, `idLabel`, `shortLabel`, dan `family.label`. `id`
  tidak ikut dicari.
- Tidak membedakan huruf besar/kecil. Semua karakter selain huruf dan angka
  (spasi, tanda hubung, kurung, garis bawah) dianggap pemisah kata.
- Setiap kata di `q` harus muncul di salah satu kolom di atas, urutan bebas.
  Kata boleh berupa potongan: `dumb` cocok dengan "Dumbbell".
- Karena memakai potongan kata, kata pendek bisa ikut mencocokkan nama lain
  yang mengandungnya.
- `Single-Arm Row`, `single arm row`, `ROW single_arm` memberi hasil yang
  sama.

Contoh (data katalog saat ini; `catalogVersion` di production bisa berbeda):

`GET /api/v1/catalog/exercises?q=curl`

| id | enLabel | shortLabel |
|---|---|---|
| `barbell_curl` | Bicep Curl (Barbell) | Bicep Curl (Barbell) |
| `barbell_preacher_curl` | Preacher Curl (Barbell) | Preacher Curl (Barbell) |
| `curl` | Bicep Curl (Dumbbell) | Bicep Curl (Dumbbell) |
| `hammer_curl` | Hammer Curl (Dumbbell) | Hammer Curl (Dumbbell) |
| `leg_curl` | Leg Curl (Machine) | Leg Curl (Machine) |
| `seated_dumbbell_curl` | Seated Bicep Curl (Dumbbell) | Bicep Curl (Dumbbell) |
| `seated_dumbbell_hammer_curl` | Seated Hammer Curl (Dumbbell) | Hammer Curl (Dumbbell) |
| `single_arm_dumbbell_preacher_curl` | Single-Arm Preacher Curl (Dumbbell) | Preacher Curl (Dumbbell) |

`GET /api/v1/catalog/exercises?q=bicep` → `barbell_curl`, `curl`,
`seated_dumbbell_curl`.

`GET /api/v1/catalog/exercises?q=single%20arm%20row` →
`landmine_single_arm_row`, `row` ("Single-Arm Row (Dumbbell)"),
`single_arm_cable_row` ("Single-Arm Row (Cable)").

`GET /api/v1/catalog/exercises?q=row&equipment=dumbbell` →
`bent_over_dumbbell_row`, `chest_supported_dumbbell_row`,
`dumbbell_renegade_row`, `dumbbell_seal_row`, `incline_bench_dumbbell_row`,
`row`.

Tidak ada hasil bukan error:

```json
{ "catalogVersion": "86", "exercises": [], "nextCursor": null }
```

## Pagination

- Tanpa `limit` dan `cursor`: semua hasil (setelah filter dan `q`) dalam satu
  respons, `nextCursor: null`.
- Dengan `limit`: maksimal `limit` item per halaman. `nextCursor` berisi string
  selama masih ada halaman berikutnya dan `null` di halaman terakhir (termasuk
  ketika jumlah hasil pas habis dibagi `limit`).
- Halaman berikutnya: kirim ulang **filter dan `q` yang sama** ditambah
  `cursor=<nextCursor>`. `limit` boleh berganti antarhalaman; kalau `limit`
  tidak dikirim bersama `cursor`, ukuran halaman 15.
- Perlakukan `cursor` sebagai string opak: jangan diurai, diubah, atau disimpan
  lintas sesi. Encode dengan `encodeURIComponent` saat dipasang di URL.
- Perbedaan huruf besar/kecil atau tanda baca di `q` tidak membuat cursor
  ditolak (`q=Curl` dan `q=curl` dianggap sama), tetapi kata yang berbeda,
  filter yang berbeda, atau cursor tanpa filter yang sama ditolak.

Contoh:

```
GET /api/v1/catalog/exercises?q=curl&limit=2
200 { "catalogVersion": "86",
      "exercises": [ { "id": "barbell_curl", ... }, { "id": "barbell_preacher_curl", ... } ],
      "nextCursor": "eyJhZnRlciI6...BdH18" }

GET /api/v1/catalog/exercises?q=curl&limit=2&cursor=eyJhZnRlciI6...BdH18
200 { "catalogVersion": "86",
      "exercises": [ { "id": "curl", ... }, { "id": "hammer_curl", ... } ],
      "nextCursor": "..." }
```

### Katalog berubah di tengah pagination

Setiap halaman membawa `catalogVersion`. Kalau nilainya berbeda dari halaman
pertama (misalnya ada exercise baru ditambahkan), buang hasil yang sudah
dikumpulkan dan mulai lagi dari halaman pertama. Backend tidak menolak cursor
dalam kasus ini, karena respons katalog di-cache publik (60 detik, stale hingga
300 detik).

## Pola implementasi di mobile

1. **Debounce input pencarian** sekitar 300 ms. Jangan kirim `q` kalau input
   kosong atau hanya spasi/tanda baca; tampilkan daftar tanpa `q`.
2. **Reset ke halaman pertama** setiap kali `q` atau filter berubah. Buang
   `nextCursor` lama.
3. **Abaikan respons basi.** Simpan kunci permintaan terakhir (`q` + filter)
   atau batalkan request sebelumnya (`AbortController`); jangan tampilkan
   respons yang datang untuk input lama.
4. **Infinite scroll:** muat halaman berikutnya hanya kalau `nextCursor` tidak
   `null`, dan hanya satu request halaman berikutnya dalam satu waktu.
5. **Kunci daftar dengan `mode` + `id`**, bukan label. Gunakan `enLabel` /
   `idLabel` untuk nama lengkap dan `shortLabel` untuk tampilan ringkas.
6. **Alternatif tanpa pagination:** katalog masih kecil (159 exercise aktif),
   jadi memuat semua sekali lalu menyaring di perangkat tetap valid. Kalau
   memilih ini, simpan `catalogVersion` dan muat ulang saat nilainya berubah.

Sketsa (TypeScript):

```ts
async function fetchPage(filters: Record<string, string>, q: string, cursor?: string, limit = 15) {
  const params = new URLSearchParams(filters);
  if (q.trim()) params.set("q", q.trim());
  params.set("limit", String(limit));
  if (cursor) params.set("cursor", cursor);
  const response = await fetch(`${API}/api/v1/catalog/exercises?${params}`);
  if (!response.ok) throw await response.json();
  return response.json() as Promise<{ catalogVersion: string; exercises: Exercise[]; nextCursor: string | null }>;
}
```

`URLSearchParams` sudah meng-encode `q` dan `cursor`.

## Error

| Status | `error.code` | Penyebab | Penanganan client |
|---|---|---|---|
| 400 | `VALIDATION_ERROR` | `q` kosong/hanya spasi atau tanda baca, `q` > 120 karakter, `limit` di luar 1–100 atau bukan bilangan bulat, parameter dikirim dua kali, atau parameter tidak dikenal | Jangan kirim request seperti ini; validasi input sebelum memanggil API. |
| 400 | `INVALID_CURSOR` | Cursor dipakai dengan filter/`q` berbeda, diubah, atau tidak valid | Mulai lagi dari halaman pertama tanpa `cursor`. |

Contoh respons error:

```json
{
  "error": {
    "code": "INVALID_CURSOR",
    "message": "The cursor belongs to a different exercise filter"
  },
  "requestId": "9d72c112-f43c-43ef-b762-40cf6356e520"
}
```

## Checklist verifikasi

- [ ] Tanpa `q`/`limit`/`cursor`, daftar exercise sama seperti sebelumnya.
- [ ] `q=curl` menampilkan semua exercise curl, termasuk `leg_curl`.
- [ ] `q=single arm row` dan `q=Single-Arm Row` memberi hasil yang sama.
- [ ] Pencarian digabung filter (misalnya `equipment=dumbbell`) hanya
      menampilkan hasil yang memenuhi keduanya.
- [ ] Infinite scroll berhenti saat `nextCursor` `null`, tanpa item ganda.
- [ ] Mengubah `q` atau filter saat scroll mengembalikan daftar ke atas dan
      tidak mencampur hasil lama.
- [ ] Mengetik cepat tidak menampilkan hasil untuk kata yang sudah dihapus.
- [ ] Input kosong atau hanya tanda baca tidak memicu error di layar.
- [ ] `INVALID_CURSOR` ditangani dengan memuat ulang dari halaman pertama.
