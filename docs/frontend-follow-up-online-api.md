# Follow-up frontend lengkap: seluruh perubahan API backend

Pembaruan 5 Desember 2026 (media katalog saja; kontrak API tidak berubah):

- `pushup` ("Push-Up (No Equipment)") dan `decline_pushup` ("Decline Push-Up
  (Bench)"), keduanya mode `calisthenics`, sekarang punya GIF
  (`primaryMediaUrl`), video utama, dan `tutorialVideoUrl` YouTube di detail
  exercise.
- `catalogVersion` exercise naik, jadi segarkan cache katalog.
- Status: sudah aktif di database/storage production, tanpa deploy.

Pembaruan 4 Desember 2026 (migrasi 0062, katalog saja; kontrak API tidak
berubah):

- Ada latihan gym baru `barbell_preacher_curl`, "Preacher Curl (Barbell)"
  (label ID = EN). Alatnya barbel **dan** bench
  (`requirements: [["barbell","bench"]]`; EZ bar termasuk barbel, bantalan
  preacher dianggap bench), 3 set × 10 repetisi, otot utama `biceps`,
  pendukung `forearms`.
- Family `preacher_curl` ("Preacher Curl"), `shortLabel: "Preacher Curl
  (Barbell)"`.
- Pencarian `q=curl` dan `q=preacher` sekarang juga mengembalikan
  `barbell_preacher_curl`.
- Di scan alat, latihan ini masuk `ready` kalau barbel dan bench terdeteksi,
  dan `needsMoreEquipment` dengan `missingEquipmentOptions: [["bench"]]` kalau
  hanya barbel.
- Media: GIF, video utama, dan `tutorialVideoUrl` YouTube sudah tersedia.
- `catalogVersion` exercise naik, jadi segarkan cache katalog.
- Status: migrasi 0062 sudah diterapkan di database Neon. Latihan ini langsung
  muncul di API tanpa deploy.

Pembaruan 4 Desember 2026 (migrasi 0061, katalog saja; kontrak API tidak
berubah):

- Ada latihan gym baru `barbell_curl`, "Bicep Curl (Barbell)" (label ID = EN).
  Alatnya barbel saja (`requirements: [["barbell"]]`; EZ bar termasuk barbel),
  3 set × 10 repetisi, otot utama `biceps`, pendukung `forearms`.
- Family `curl` ("Bicep Curl"), `shortLabel: "Bicep Curl (Barbell)"`.
- Pencarian `q=curl` dan `q=bicep` sekarang juga mengembalikan `barbell_curl`.
- Di scan alat, latihan ini masuk `ready` kalau barbel terdeteksi.
- Media: GIF, video utama, dan `tutorialVideoUrl` YouTube sudah tersedia.
- `catalogVersion` exercise naik, jadi segarkan cache katalog.
- Status: migrasi 0061 sudah diterapkan di database Neon. Latihan ini langsung
  muncul di API tanpa deploy.

Pembaruan 4 Desember 2026 (media katalog saja; kontrak API tidak berubah):

- `incline_barbell_bench_press` ("Incline Bench Press (Barbell)"),
  `decline_barbell_bench_press` ("Decline Bench Press (Barbell)"), dan
  `barbell_row` ("Row (Barbell)") sekarang punya GIF (`primaryMediaUrl`), video
  utama, dan `tutorialVideoUrl` YouTube di detail exercise.
- `catalogVersion` exercise naik, jadi segarkan cache katalog.
- Status: sudah aktif di database/storage production, tanpa deploy.

Pembaruan 3 Desember 2026 (media katalog saja; kontrak API tidak berubah):

- `bent_over_dumbbell_row` ("Bent-Over Row (Dumbbell)"), `row`
  ("Single-Arm Row (Dumbbell)"), dan `bench_press` ("Bench Press (Barbell)")
  sekarang punya GIF (`primaryMediaUrl`), video utama, dan `tutorialVideoUrl`
  YouTube di detail exercise.
- `catalogVersion` exercise naik, jadi segarkan cache katalog.
- Status: sudah aktif di database/storage production, tanpa deploy.

Pembaruan 2 Desember 2026 (migrasi 0060, label katalog saja; kontrak API tidak
berubah):

- `curl`: "Curl (Dumbbell)" → "Bicep Curl (Dumbbell)" (`idLabel`, `enLabel`,
  dan `shortLabel`).
- `seated_dumbbell_curl`: "Seated Curl (Dumbbell)" → "Seated Bicep Curl
  (Dumbbell)", `shortLabel: "Bicep Curl (Dumbbell)"`.
- Family `curl` berganti label dari "Curl" menjadi "Bicep Curl" (ID tetap
  `curl`).
- `single_arm_dumbbell_preacher_curl` tetap bernama "Single-Arm Preacher Curl
  (Dumbbell)", tetapi pindah ke family baru `preacher_curl` ("Preacher Curl")
  dengan `shortLabel: "Preacher Curl (Dumbbell)"`.
- Hammer curl (`hammer_curl`, `seated_dumbbell_hammer_curl`) dan `leg_curl`
  tidak berubah. ID, alat, otot, media, dan program tersimpan juga tetap;
  riwayat workout lama tetap menampilkan nama saat dicatat. Cocokkan latihan
  lewat `id`, bukan label. Kalau UI mengelompokkan berdasarkan `family.id`,
  preacher curl sekarang ada di kelompok sendiri.
- `q=bicep` sekarang menemukan `curl` dan `seated_dumbbell_curl`.
- `catalogVersion` exercise naik, jadi segarkan cache katalog.
- Status: migrasi 0060 sudah diterapkan di database Neon, tanpa deploy.

Pembaruan 2 Desember 2026 (pencarian `q` di `GET /catalog/exercises`; aditif,
butuh deploy backend):

- Parameter opsional `q` (1–120 karakter) mencari di `enLabel`, `idLabel`,
  `shortLabel`, dan label family. Tidak membedakan huruf besar/kecil; tanda
  hubung, kurung, dan garis bawah dianggap spasi. Setiap kata harus muncul
  (boleh potongan kata, urutan bebas): `q=single arm row` menemukan "Single-Arm
  Row (Dumbbell)", `q=curl` menemukan semua latihan curl.
- `q` digabung dengan filter lain (AND) dan diterapkan sebelum pagination.
  Saat lanjut ke halaman berikutnya kirim `q` yang sama; cursor dari pencarian
  lain ditolak `400 INVALID_CURSOR`.
- Urutan hasil tetap `mode` lalu `id` (tanpa peringkat relevansi). Tanpa `q`
  respons tidak berubah.
- `q` kosong, hanya spasi/tanda baca, atau lebih dari 120 karakter ditolak
  `400 VALIDATION_ERROR`. Disarankan debounce input pencarian di client.
- Panduan lengkap pencarian dan pagination:
  `docs/frontend-pencarian-dan-pagination-exercise.md`.

Pembaruan 2 Desember 2026 (pagination opsional `GET /catalog/exercises`; aditif,
butuh deploy backend):

- Parameter baru `limit` (1–100) dan `cursor`. Tanpa keduanya, respons tetap
  berisi seluruh latihan yang lolos filter seperti sebelumnya.
- Respons sekarang selalu punya `nextCursor`: string kalau masih ada halaman
  berikutnya, `null` di halaman terakhir atau kalau tidak memakai pagination.
- Halaman berikutnya: kirim ulang filter yang **sama** ditambah
  `cursor=<nextCursor>`. `limit` boleh berganti; kalau `limit` tidak dikirim
  bersama `cursor`, default 15. Cursor dengan filter berbeda atau yang diubah
  ditolak `400 INVALID_CURSOR`; `limit` di luar 1–100 ditolak
  `400 VALIDATION_ERROR`.
- Urutan tetap `mode` lalu `id`, dan pagination diterapkan setelah filter.
- Setiap halaman membawa `catalogVersion`. Kalau nilainya berubah dibanding
  halaman pertama, mulai ulang dari halaman pertama.
- Contoh: `GET /catalog/exercises?mode=gym&limit=15` →
  `{ "catalogVersion": "86", "exercises": [...15 item], "nextCursor": "eyJ..." }`,
  lalu `GET /catalog/exercises?mode=gym&limit=15&cursor=eyJ...`.

Pembaruan 2 Desember 2026 (migrasi 0059, label katalog saja; kontrak API tidak
berubah):

- Latihan gym `row` berganti nama dari "Row (Dumbbell)" menjadi "Single-Arm Row
  (Dumbbell)" (`idLabel` dan `enLabel`), agar jelas bedanya dengan
  `bent_over_dumbbell_row` (dua tangan). ID, alat, otot, family `row`, dan
  `shortLabel: "Row (Dumbbell)"` tidak berubah.
- Program tersimpan tetap merujuk ke `row`. Snapshot, log, dan receipt workout
  lama tetap menampilkan nama saat dicatat; jangan cocokkan latihan lewat label,
  pakai `id`.
- Media `chest_supported_dumbbell_row` (GIF, video utama, dan
  `tutorialVideoUrl` YouTube) juga sudah tersedia.
- `catalogVersion` exercise naik, jadi segarkan cache katalog.
- Status: migrasi 0059 sudah diterapkan di database Neon, tanpa deploy.

Pembaruan 2 Desember 2026 (migrasi 0058, katalog saja; kontrak API tidak
berubah):

- Ada latihan gym baru `single_arm_dumbbell_preacher_curl`, "Single-Arm
  Preacher Curl (Dumbbell)" (label ID = EN). Alatnya dumbbell **dan** bench
  (`requirements: [["dumbbell","bench"]]`), 3 set × 12 repetisi, otot utama
  `biceps`, pendukung `forearms`.
- Family `curl` ("Curl"), `shortLabel: "Curl (Dumbbell)"`, sama dengan `curl`
  dan `seated_dumbbell_curl` yang tidak berubah. Pakai `id` atau label lengkap
  untuk membedakannya.
- Di scan alat, latihan ini masuk `ready` kalau dumbbell dan bench terdeteksi,
  dan `needsMoreEquipment` dengan `missingEquipmentOptions: [["bench"]]` kalau
  hanya dumbbell.
- Media: GIF, video utama, dan `tutorialVideoUrl` YouTube sudah tersedia.
- `catalogVersion` exercise naik, jadi segarkan cache katalog.
- Status: migrasi 0058 sudah diterapkan di database Neon. Latihan ini langsung
  muncul di API tanpa deploy.

Pembaruan 2 Desember 2026 (migrasi 0057, katalog saja; kontrak API tidak
berubah):

- Ada latihan gym baru `seated_dumbbell_hammer_curl`, "Seated Hammer Curl
  (Dumbbell)" (label ID = EN). Alatnya dumbbell **dan** bench
  (`requirements: [["dumbbell","bench"]]`), 3 set × 10 repetisi, otot utama
  `biceps`, pendukung `forearms`.
- Family `hammer_curl` ("Hammer Curl"), `shortLabel: "Hammer Curl (Dumbbell)"`,
  sama dengan versi berdiri `hammer_curl` yang tidak berubah. Pakai `id` atau
  label lengkap untuk membedakan keduanya.
- Di scan alat, latihan ini masuk `ready` kalau dumbbell dan bench terdeteksi,
  dan `needsMoreEquipment` dengan `missingEquipmentOptions: [["bench"]]` kalau
  hanya dumbbell.
- Media: GIF, video utama, dan `tutorialVideoUrl` YouTube sudah tersedia.
  `hammer_curl` (versi berdiri) juga sudah punya GIF, video utama, dan tutorial.
- `catalogVersion` exercise naik, jadi segarkan cache katalog.
- Status: migrasi 0057 sudah diterapkan di database Neon. Latihan ini langsung
  muncul di API tanpa deploy.

Pembaruan 1 Desember 2026 (migrasi 0056, katalog saja; kontrak API tidak
berubah):

- Ada latihan gym baru `seated_dumbbell_curl`, "Seated Curl (Dumbbell)" (label
  ID = EN). Alatnya dumbbell **dan** bench
  (`requirements: [["dumbbell","bench"]]`), 3 set × 12 repetisi, otot utama
  `biceps`, pendukung `forearms`.
- Family `curl` ("Curl"), `shortLabel: "Curl (Dumbbell)"`, sama dengan versi
  berdiri `curl` yang tidak berubah. Pakai `id` atau label lengkap untuk
  membedakan keduanya.
- Di scan alat, latihan ini masuk `ready` kalau dumbbell dan bench terdeteksi,
  dan `needsMoreEquipment` dengan `missingEquipmentOptions: [["bench"]]` kalau
  hanya dumbbell.
- Media: GIF, video utama, dan `tutorialVideoUrl` YouTube sudah tersedia. `curl`
  (versi berdiri) juga sudah punya GIF, video utama, dan tutorial.
- `catalogVersion` exercise naik, jadi segarkan cache katalog.
- Status: migrasi 0056 sudah diterapkan di database Neon. Latihan ini langsung
  muncul di API tanpa deploy.

Pembaruan 1 Desember 2026 (migrasi 0055, katalog saja; kontrak API tidak
berubah):

- Ada latihan gym baru `seated_dumbbell_front_raise`, "Seated Front Raise
  (Dumbbell)" (label ID = EN). Alatnya dumbbell **dan** bench
  (`requirements: [["dumbbell","bench"]]`), 3 set × 10 repetisi, otot utama
  `shoulders`.
- Family `front_raise` ("Front Raise"), `shortLabel: "Front Raise (Dumbbell)"`,
  sama dengan versi berdiri `dumbbell_front_raise` yang tidak berubah. Pakai
  `id` atau label lengkap untuk membedakan keduanya.
- Di scan alat, latihan ini masuk `ready` kalau dumbbell dan bench terdeteksi,
  dan `needsMoreEquipment` dengan `missingEquipmentOptions: [["bench"]]` kalau
  hanya dumbbell.
- Media: GIF, video utama, dan `tutorialVideoUrl` YouTube sudah tersedia.
- `catalogVersion` exercise naik, jadi segarkan cache katalog.
- Status: migrasi 0055 sudah diterapkan di database Neon. Latihan ini langsung
  muncul di API tanpa deploy.

Pembaruan 1 Desember 2026 (migrasi 0054, katalog saja; kontrak API tidak
berubah):

- Ada latihan gym baru `dumbbell_front_raise`, "Front Raise (Dumbbell)" (label
  ID = EN). Alatnya dumbbell saja (`requirements: [["dumbbell"]]`), 3 set × 10
  repetisi, otot utama `shoulders`.
- Family baru: `family: { "id": "front_raise", "label": "Front Raise" }`,
  `shortLabel: "Front Raise (Dumbbell)"`. Lateral raise tetap family
  `lateral_raise` dan tidak berubah.
- Di scan alat, latihan ini masuk `ready` kalau dumbbell terdeteksi.
- Media: GIF, video utama, dan `tutorialVideoUrl` YouTube sudah tersedia.
- `catalogVersion` exercise naik, jadi segarkan cache katalog.
- Status: migrasi 0054 sudah diterapkan di database Neon. Latihan ini langsung
  muncul di `GET /catalog/exercises` tanpa deploy; `shortLabel`/`family` baru
  muncul setelah backend dengan migrasi 0053 dideploy.

Pembaruan 30 November 2026 (migrasi 0053, nama master dan nama pendek untuk
template; field tambahan, client lama tetap aman):

- Setiap latihan katalog punya `family` (nama master) dan `shortLabel` (nama
  pendek untuk template = label family + alat). Contoh:
  `single_arm_lying_dumbbell_triceps_extension` →
  `shortLabel: "Triceps Extension (Dumbbell)"`,
  `family: { "id": "triceps_extension", "label": "Triceps Extension" }`.
- Yang dibuang dari nama: Seated, Standing, Single-Arm, Single-Leg, Lying,
  Bent-Over, dan "Overhead" khusus Triceps Extension. Incline/Decline/Flat/
  Floor, grip, dan teknik tetap bagian dari nama. Bahasa Inggris untuk semua
  locale. `idLabel`/`enLabel` (nama lengkap) tidak berubah.
- `shortLabel` tidak unik: beberapa varian bisa punya nama pendek sama
  (misalnya 6 latihan "Triceps Extension (Dumbbell)"). Pakai `id` untuk
  identitas, dan label lengkap bila varian perlu dibedakan (misalnya detail).
- Field ini ada (wajib) di `GET /catalog/exercises`, detail
  `GET /catalog/exercises/{mode}/{id}`, dan item scan alat (`ready` /
  `needsMoreEquipment`).
- Di latihan program (`GET /catalog/programs`, rekomendasi, dan program custom
  list/detail/create/patch) field ini ditambahkan saat dibaca dari katalog
  terkini; nilainya `null` untuk latihan buatan user.
- Mengirim balik latihan program apa adanya (misalnya `plan.exercises` sebagai
  `exerciseSnapshot` workout, atau `exercisePrescriptions` program custom)
  tetap diterima: `shortLabel`/`family` di input diabaikan dan tidak disimpan.
  Snapshot riwayat workout tidak mendapat field ini.
- `catalogVersion` exercise naik, jadi segarkan cache katalog.
- Status: migrasi 0053 sudah diterapkan di database Neon. Field baru baru muncul
  di API setelah backend versi baru dideploy.

Pembaruan 30 November 2026 (migrasi 0052, katalog saja; kontrak API tidak
berubah):

- Ada latihan gym baru `single_arm_lying_dumbbell_triceps_extension`,
  "Single-Arm Lying Triceps Extension (Dumbbell)" (label ID = EN; single-arm
  skull crusher). Alatnya dumbbell **dan** bench
  (`requirements: [["dumbbell","bench"]]`), 3 set × 12 repetisi, otot utama
  `triceps`.
- `lying_dumbbell_triceps_extension` (versi dua tangan) tetap ada dan tidak
  berubah.
- Di scan alat, latihan baru ini masuk `ready` kalau dumbbell dan bench
  terdeteksi, dan `needsMoreEquipment` dengan
  `missingEquipmentOptions: [["bench"]]` kalau hanya dumbbell.
- `catalogVersion` exercise naik, jadi segarkan cache katalog.
- Status: migrasi 0052 sudah diterapkan di database Neon. Latihan ini langsung
  muncul di API tanpa deploy.

Pembaruan 30 November 2026 (migrasi 0051, katalog saja; kontrak API tidak
berubah):

- Ada latihan gym baru `seated_single_arm_overhead_dumbbell_triceps_extension`,
  "Seated Single-Arm Overhead Triceps Extension (Dumbbell)" (label ID = EN).
  Alatnya dumbbell **dan** bench (`requirements: [["dumbbell","bench"]]`),
  3 set × 10 repetisi, otot utama `triceps`.
- Latihan overhead triceps extension lain tidak berubah.
- Di scan alat, latihan baru ini masuk `ready` kalau dumbbell dan bench
  terdeteksi, dan `needsMoreEquipment` dengan
  `missingEquipmentOptions: [["bench"]]` kalau hanya dumbbell.
- `catalogVersion` exercise naik, jadi segarkan cache katalog.
- Status: migrasi 0051 sudah diterapkan di database Neon. Latihan ini langsung
  muncul di API tanpa deploy.

Pembaruan 30 November 2026 (migrasi 0050, katalog saja; kontrak API tidak
berubah):

- Ada latihan gym baru `seated_overhead_dumbbell_triceps_extension`, "Seated
  Overhead Triceps Extension (Dumbbell)" (label ID = EN). Alatnya dumbbell
  **dan** bench (`requirements: [["dumbbell","bench"]]`), 3 set × 10 repetisi,
  otot utama `triceps`.
- `triceps_extension` ("Overhead Triceps Extension (Dumbbell)", berdiri,
  dumbbell saja) tetap ada dan tidak berubah.
- Di scan alat, latihan baru ini masuk `ready` kalau dumbbell dan bench
  terdeteksi, dan `needsMoreEquipment` dengan
  `missingEquipmentOptions: [["bench"]]` kalau hanya dumbbell.
- `catalogVersion` exercise naik, jadi segarkan cache katalog.
- Status: migrasi 0050 sudah diterapkan di database Neon. Latihan ini langsung
  muncul di API tanpa deploy.

Pembaruan 30 November 2026 (migrasi 0048 dan 0049, katalog saja; kontrak API
tidak berubah):

- `triceps_extension` berganti label dari "Ekstensi Trisep (Dumbbell)" /
  "Triceps Extension (Dumbbell)" menjadi "Overhead Triceps Extension (Dumbbell)"
  (label ID = EN). ID, alat, set/rep, otot, movement tags, dan media tetap.
  Program yang memakainya otomatis menampilkan nama baru; riwayat workout lama
  tetap menampilkan label yang tersimpan di snapshot.
- Ada latihan gym baru `single_arm_overhead_dumbbell_triceps_extension`,
  "Single-Arm Overhead Triceps Extension (Dumbbell)" (label ID = EN). Alatnya
  dumbbell saja (`requirements: [["dumbbell"]]`), 3 set × 10 repetisi, otot
  utama `triceps`. Di scan alat masuk `ready` kalau dumbbell terdeteksi.
- `single_arm_overhead_cable_triceps_extension` (versi kabel) tidak berubah.
- `catalogVersion` exercise naik, jadi segarkan cache katalog.
- Status: migrasi 0048 dan 0049 sudah diterapkan di database Neon. Perubahan ini
  langsung muncul di API tanpa deploy.

Pembaruan 30 November 2026 (migrasi 0047, katalog saja; kontrak API tidak
berubah):

- Ada latihan gym baru `seated_dumbbell_lateral_raise`, "Seated Lateral Raise
  (Dumbbell)" (label ID = EN). Alatnya dumbbell **dan** bench
  (`requirements: [["dumbbell","bench"]]`), 3 set × 10 repetisi, otot utama
  `shoulders`.
- `raise` ("Lateral Raise (Dumbbell)", berdiri, dumbbell saja) tetap ada dan
  tidak berubah.
- Di scan alat, latihan baru ini masuk `ready` kalau dumbbell dan bench
  terdeteksi, dan `needsMoreEquipment` dengan
  `missingEquipmentOptions: [["bench"]]` kalau hanya dumbbell.
- `catalogVersion` exercise naik, jadi segarkan cache katalog.
- Status: migrasi 0047 sudah diterapkan di database Neon. Latihan ini langsung
  muncul di API tanpa deploy.

Pembaruan 30 November 2026 (migrasi 0046, katalog saja; kontrak API tidak
berubah):

- Ada latihan gym baru `bent_over_dumbbell_triceps_kickback`, "Bent-Over Triceps
  Kickback (Dumbbell)" (label ID = EN). Gerakannya berdiri membungkuk dengan
  kedua lengan sekaligus, tanpa bench. Alatnya dumbbell saja
  (`requirements: [["dumbbell"]]`), 3 set × 12 repetisi, otot utama `triceps`.
- `dumbbell_triceps_kickback` (versi bench, dumbbell + bench) tetap ada dan
  tidak berubah.
- Di scan alat, latihan baru ini masuk `ready` kalau dumbbell terdeteksi.
- `catalogVersion` exercise naik, jadi segarkan cache katalog.
- Status: migrasi 0046 sudah diterapkan di database Neon. Latihan ini langsung
  muncul di API tanpa deploy.

Pembaruan 29 November 2026 (migrasi 0045, katalog saja; kontrak API tidak
berubah):

- Empat latihan fly dumbbell berganti label. ID-nya tetap:

  | ID | Label lama | Label baru (EN = ID) |
  |---|---|---|
  | `dumbbell_fly` | Fly (Dumbbell) | Chest Fly (Dumbbell) |
  | `incline_dumbbell_fly` | Incline Fly (Dumbbell) | Incline Chest Fly (Dumbbell) |
  | `decline_dumbbell_fly` | Decline Fly (Dumbbell) | Decline Chest Fly (Dumbbell) |
  | `dumbbell_floor_fly` | Floor Fly (Dumbbell) | Floor Chest Fly (Dumbbell) |

- Alat, set/rep, otot, movement tags, dan media tidak berubah.
- `catalogVersion` exercise naik, jadi segarkan cache katalog.
- Riwayat workout lama tetap menampilkan label yang tersimpan di snapshot.
- Status: migrasi 0045 sudah diterapkan di database Neon. Label baru langsung
  muncul di API tanpa deploy.

Pembaruan 29 November 2026 (migrasi 0044, katalog saja; kontrak API tidak
berubah):

- Dua latihan gym baru untuk trisep, keduanya memakai dumbbell **dan** bench
  (`requirements: [["dumbbell","bench"]]`), 3 set × 12 repetisi, otot utama
  `triceps`:
  - `dumbbell_triceps_kickback`, "Triceps Kickback (Dumbbell)".
  - `lying_dumbbell_triceps_extension`, "Lying Triceps Extension (Dumbbell)"
    (skull crusher).
- `triceps_extension` ("Triceps Extension (Dumbbell)", dumbbell saja) tetap ada
  dan tidak berubah.
- Di scan alat, keduanya masuk `ready` kalau dumbbell dan bench terdeteksi, dan
  `needsMoreEquipment` dengan `missingEquipmentOptions: [["bench"]]` kalau hanya
  dumbbell.
- `catalogVersion` exercise naik, jadi segarkan cache katalog.
- Status: migrasi 0044 sudah diterapkan di database Neon. Latihan ini langsung
  muncul di API tanpa deploy.

Pembaruan 29 November 2026 (migrasi 0043, katalog saja; kontrak API tidak
berubah):

- Ada latihan gym baru `seated_dumbbell_shoulder_press`, "Seated Shoulder Press
  (Dumbbell)" / "Press Bahu Duduk (Dumbbell)". Alatnya dumbbell **dan** bench
  (`requirements: [["dumbbell","bench"]]`), 3 set × 10 repetisi, otot utama
  `shoulders` dan pendukung `triceps`.
- `dumbbell_shoulder_press` ("Shoulder Press (Dumbbell)", dumbbell saja) tetap
  ada dan tidak berubah.
- Di scan alat, latihan baru masuk `ready` kalau dumbbell dan bench terdeteksi,
  dan masuk `needsMoreEquipment` dengan `missingEquipmentOptions: [["bench"]]`
  kalau hanya dumbbell.
- Belum ada GIF, video, atau tutorial untuk latihan ini (`primaryMediaUrl: null`).
- `catalogVersion` exercise naik, jadi segarkan cache katalog.
- Status: migrasi 0043 sudah diterapkan di database Neon. Karena hanya berupa
  data, latihan ini langsung muncul di API tanpa deploy.

Pembaruan 28 November 2026 (migrasi 0040, katalog saja; kontrak API tidak
berubah):

- Latihan `pec_deck_butterfly_machine` berganti label menjadi "Seated Butterfly
  (Machine)" / "Seated Butterfly (Mesin)". ID-nya tetap.
- Ada dua latihan gym baru:
  - `seated_pec_deck_fly_machine` ("Seated Pec Deck Fly (Machine)"), memakai alat
    baru `seated_pec_deck_fly_machine`.
  - `seated_reverse_fly_machine` ("Seated Reverse Fly (Machine)"), memakai
    `pec_deck_machine`.
- Alat `pec_deck_machine` berganti nama menjadi "Butterfly Machine (Chest/Rear
  Delt)".
- `catalogVersion` exercise dan equipment naik, jadi segarkan cache katalog.
- Riwayat workout lama tetap menampilkan label yang tersimpan di snapshot.
- Status: migrasi 0040 belum diterapkan di database Neon, jadi perubahan ini
  belum terlihat di API.

Pembaruan 26 November 2026: record workout punya mode **lari** (`source: "run"`,
`mode: "running"`), untuk lari live dengan GPS dan rute, maupun lari lampau yang
diinput manual. Respons history dan `GET /workouts?mode=running` bisa berisi
`mode: "running"` dengan `runLog` dan tanpa exercise. Lihat
[handoff mode lari](frontend-follow-up-running-workout.md). Migrasi 0039 sudah
diterapkan dan backend sudah di-deploy. Sesi lari tidak muncul di sync legacy.

Pembaruan15 November2026: [`setLog` API dikelompokkan per exercise](frontend-follow-up-workout-grouped-set-log.md).
Request grup baru dan flat lama diterima; fresh POST, GET detail dan list
mengembalikan grup berisi `exerciseId`, `exerciseMode`, dan `sets`. Contoh flat
di bagian historis dokumen ini tetap format input kompatibilitas. Receipt lama
direplay persis. Tidak ada migrasi database; frontend perlu membaca bentuk grup.

Pembaruan15 November2026: respons POST workout dan GET detail menambahkan
[`comparison` per set dengan latihan terakhir](frontend-follow-up-workout-comparison.md),
termasuk actual sebelumnya dan delta beban/repetisi/durasi. Tidak membutuhkan
migrasi; field terpisah dari snapshot workout dan tidak ditambahkan ke list.

Pembaruan27 Oktober2026: [estimasi kalori workout dihapus](frontend-follow-up-workout-without-calories.md).
Durasi total tetap dipertahankan. Submit baru menghasilkan metrics2 tanpa energy;
hapus input energyActivityCode/workoutBodyweightKg. Nutrisi tidak berubah.

Pembaruan26 Oktober2026: [kontrak hasil workout](frontend-follow-up-workout-result-metrics.md)
menambahkan trackingType, target/actual waktu tahan, timing sesi eksplisit,
pemetaan otot kanonis (estimasi kalori awal dibatalkan27 Oktober). Statistik kini
membedakan unknown dari0. **Membutuhkan migrasi0024 dan pembaca nullable baru;
migrasi/deploy metrics belum dilakukan.** Bagian baru ini melengkapi contoh
repetisi lama, bukan mengubah data historis atau menambah request preview.

Tanggal: 20 Oktober 2026. Mengikuti `backend-online-mode-follow-up.md` dari mobile.
Pembaruan 21 Oktober 2026: workout manual mendukung gerakan baru dalam satu
submit atomik, mengikuti `backend-manual-workout-atomic-follow-up.md`.
Pembaruan 22 Oktober 2026: profil dan rekomendasi mendukung multi-pilih target
otot (`focusAreas`), mengikuti `backend-multi-muscle-focus-follow-up.md`.
Implementasi **source lokal** selesai; bukan klaim sudah deploy. Revisi multi-otot
memerlukan migrasi **0021_multi_muscle_focus** sebelum source baru digunakan.
Tidak ada dependensi/env baru, penghapusan storage lama, atau write akun production.

Pembaruan 23 Oktober 2026: rekomendasi v3 memperbaiki pembagian fokus dan variasi
latihan. Memerlukan migrasi katalog **0022_richer_workout_programs** dan deploy
source dengan `capabilities.balancedWorkoutRecommendations:true`. Migrasi ini
hanya menambah template publik, bukan kolom atau data akun. Detail implementasi
dan status rollout: [follow-up rekomendasi workout](backend-workout-recommendations-follow-up.md).
Migrasi 0022 sudah berhasil diterapkan; katalog publik deployment mengembalikan
41 template. Capability logika v3 belum muncul saat diperiksa, jadi source tetap
perlu redeploy. Ada temuan dependency Next.js critical terpisah yang perlu dipatch
sebelum deploy; detailnya ada di dokumen follow-up tersebut.

**Kirim dokumen ini sebagai follow-up utama ke frontend.** Isinya seluruh
perubahan yang dikerjakan: startup/setup/skip, profil dan preferensi gabungan,
program custom/jadwal, exercise buatan, workout, target nutrisi, favorit tempat,
draft/publikasi sosial, dashboard/statistik, penghapusan akun, serta aturan
versi/retry dan rollout. Revisi workout terbaru sudah termasuk: **hanya simpan
setelah selesai**, bukan start/resume atau simpan progres ke backend.

Pembaruan 23 Oktober 2026 (Record Workout): manual mendukung lintas mode profil
dan sesi gym+calisthenics. Kontrak rinci/contoh, error, rollout migrasi0023 dan
kompatibilitas pembaca ada di
[follow-up Record Workout bebas mode](frontend-follow-up-record-workout-free-mode.md).
Custom Program/rekomendasi tetap bermode tunggal. Ini perubahan source, bukan
klaim deployment; parser mobile harus mendukung mixed sebelum fitur diaktifkan.
Migrasi0023 sudah berhasil diterapkan ke database yang dikonfigurasi, dengan
verifikasi histori/profil/preferensi/receipt tetap sama. Source/capability baru
belum dideploy; temuan dependency Next.js critical yang terpisah masih belum dipatch.

Dokumen workout terpisah hanya penjelasan tambahan, **tidak perlu dikirim sebagai
pengganti dokumen lengkap ini**. Penjelasan integrasi seluruh fitur ada di bawah.

Ringkasan perubahan mobile:

- Startup memakai auth yang ada dan satu GET /me, bukan meta/bootstrap/pull rutin.
- Skip tidak menulis apa pun; setupCompleted tetap false sampai finalisasi.
- Editor menyimpan field berubah dalam satu request dan memakai respons kanonis.
- Repository fitur baru memakai endpoint resource langsung, tidak sync/push.
- Workout mengirim seluruh hasil hanya saat Selesai; progres hanya di memori.
- Histori/data lama, guard akun dan sync versi lama tetap dipertahankan.

## 1. Matriks endpoint

Semua path berikut memakai prefix `/api/v1` dan Bearer JWT, kecuali katalog publik.
Path `{id}` adalah ID resource, bukan ID akun. Ownership selalu dari JWT.

| Fitur | Endpoint langsung pada source sekarang |
| --- | --- |
| Identitas/setup/profil/preferensi | `GET /me`, **`PATCH /me`** gabungan |
| Finalisasi onboarding pertama | `POST /onboarding/complete` tetap dipertahankan |
| Program custom/jadwal | `GET/POST /programs/custom`; `GET/PATCH/DELETE /programs/custom/{id}` |
| Exercise buatan akun | `GET/POST /exercises/custom`; `GET/PATCH/DELETE /exercises/custom/{id}` |
| Workout selesai / catatan manual | `POST /workouts` satu kali setelah selesai; seluruh hasil set dikirim sekaligus |
| Histori workout | `GET /workouts`; `GET/DELETE /workouts/{id}`; tidak ada start/resume atau simpan progres |
| Favorit tempat | `GET /places`; `PUT/DELETE /places/{id}/favorite` |
| Draft sosial privat | `GET/POST /social/drafts`; `GET/PATCH/DELETE /social/drafts/{id}` |
| Dashboard/jadwal/statistik | `GET /dashboard?date=YYYY-MM-DD`; `GET /schedule?from=...&to=...`; `GET /statistics?from=...&to=...` |
| Publikasi/feed/hapus/laporan sosial | Endpoint lama `/social/posts` dan `/social/reports` tetap; publikasi harus eksplisit dan feature flag berlaku |
| Penghapusan akun | `GET/POST /account/deletion-requests` tetap, masa tunggu 7 hari dan guard inactive tetap |

Sebelumnya sebagian besar write hanya tersedia melalui sync. Route baru memakai
tabel, validator, guard akun dan stream yang sama; **sync lama tidak dihapus**.
Mobile baru tidak perlu bootstrap/pull atau membungkus write baru dengan sync.
Jangan mengirim mutasi yang sama melalui kedua protokol.

Kontrak mesin: [openapi.yaml](openapi.yaml) merujuk path/schema di
[openapi-online.json](openapi-online.json). Simpan kedua file berdampingan untuk
resolver OpenAPI/codegen. JSON dihasilkan dari DTO melalui
`scripts/export-online-openapi.ts` dan diperiksa tes agar tidak tertinggal.

## 2. Aturan umum write

```http
Authorization: Bearer <access-JWT>
Content-Type: application/json
Idempotency-Key: <UUID baru untuk satu aksi final>
```

- Semua mutasi resource baru, termasuk DELETE, membutuhkan key tersebut. DELETE memakai
  JSON `{ "baseVersion": "..." }`, bukan versi di query parameter.
- Create program/exercise/draft: `{ "id": "<ID stabil buatan client>", "data": { ... } }` → HTTP 201.
  Gunakan UUID untuk ID baru; karakter yang diterima adalah huruf/angka, `_`,
  `.`, `:`, `-`, panjang 1–255, diawali huruf/angka. ID tidak bisa diganti/dipakai
  ulang setelah dihapus. POST workout, onboarding complete, dan PATCH /me memakai
  body khusus di bagian masing-masing, bukan envelope create tersebut.
- Patch resource: `{ "baseVersion": "1", "changes": { ...field berubah } }` →
  HTTP 200 `{ "item": { ...state lengkap, "version": "2", "updatedAt": "..." } }`.
  Patch kosong/field asing ditolak. Omission mempertahankan nilai; nullable null
  menghapus nilai; array yang dikirim mengganti array lama.
- Versi adalah **string desimal** 0..9223372036854775807, bukan JSON number.
  Update/delete memerlukan versi dari respons baca/write terakhir.
- Setiap aksi tersimpan atomik bersama perubahan stream, kenaikan versi dan
  receipt. Kegagalan rollback seluruh transaksi, termasuk receipt.
- Retry selama proses masih hidup: **key dan body sama** mengembalikan respons
  sukses awal, bukan melakukan write lagi. Key untuk isi/path/aksi berbeda →
  `409 IDEMPOTENCY_KEY_REUSE`. Receipt terikat akun, mengikuti lifecycle/retensi
  receipt yang sudah ada; tidak ada TTL cleanup baru atau endpoint discovery.
- Hasil replay adalah hasil awal, bukan state paling baru bila ada edit lain.
  Refresh normal saat konflik/dibutuhkan, bukan refetch otomatis setelah sukses.
- Batas JSON 64 KiB/depth 32; mutation response 256 KiB; read response 3 MiB.
  Limit akun 120 request/menit, mutasi umum 30/menit; limit sosial lama tetap.
- Semua DELETE adalah soft-delete dengan tombstone dan versi baru. Respons
  `{ "id": "...", "deleted": true, "version": "2" }` (favorit berbeda di bawah).
  Retry key lama sukses; aksi DELETE baru pada resource yang sudah hilang →404.

Aturan resource baru di atas tidak mengganti kontrak auth, publikasi/laporan
sosial, atau penghapusan akun yang sudah tersedia. Endpoint lama tersebut tetap
memakai body/idempotensi masing-masing, dijelaskan pada bagian 8.

## 3. Startup dan skip

Pembaruan auth22 Oktober: login/register tidak mengirim callbackURL ke provider
dan tidak memeriksa flag redirect/twoFactorRedirect dari JSON. Tidak ada metode
2FA baru; validasi cookie dan sesi hidup tetap wajib. Flutter tetap mengirim
email/password (ditambah name untuk register), menerima sessionToken, lalu
mengambil accessToken melalui /auth/token. Tidak perlu WebView/redirect browser
atau perubahan payload. Reset password tetap menggunakan halaman web reset.
Source perubahan ini belum dipush/dideploy oleh pekerjaan ini; capability baru
`nativeAuthNoCallback:true` diperiksa secara operasional setelah deploy, bukan
request startup tambahan. Detail di [panduan auth proxy](frontend-follow-up-auth-proxy.md).

Restore sesi/token mengikuti proxy auth yang sudah ada, lalu **GET `/me` satu
kali**. Respons sekarang juga mencakup `userPreferences` (area, nullable)
dan `versions.userPreferences`, selain profil dan preferensi latihan yang lama:

```json
{
  "user": { "id": "00000000-0000-4000-8000-000000000001", "email": null, "status": "active" },
  "setupCompleted": false,
  "profile": null,
  "trainingPreferences": null,
  "userPreferences": null,
  "versions": { "profile": "0", "trainingPreferences": "0", "userPreferences": "0" }
}
```

Urutan startup:

1. Tanpa sesi secure storage: Welcome/Login, tanpa request data akun.
2. Dengan sesi: restore menggunakan `/auth/get-session` dan ambil JWT melalui
   `/auth/token` sesuai kontrak auth yang sudah ada. Credential `Session` hanya
   untuk auth; data privat memakai `Bearer <JWT>`, bukan sessionToken.
3. GET /me satu kali; error jaringan/401/403 bukan bukti profil kosong atau izin
   membuka akun offline.
4. Ambil data halaman yang diperlukan setelah routing. Gabungkan request sama
   yang sedang berjalan; request independen boleh paralel, tidak semua fitur
   dimuat pada startup.
5. Logout/pergantian akun membersihkan state privat di memori dan mengabaikan
   respons yang berasal dari generasi sesi sebelumnya.

Skip hanya navigasi ke dashboard terbatas: **tanpa mutasi/flag/tabel skip**.
`setupCompleted: false` tidak membedakan belum pernah setup dengan pernah skip.
Mobile tidak meminta recommendations/targets saat false, dan membersihkan hasil
personal lama di memori. Tidak ada guard `SETUP_REQUIRED` baru untuk kedua route.
`/dashboard` mengembalikan nutritionTargets/remaining null jika belum setup,
tanpa membuat profil/program/target palsu.

Wizard hanya di memori sampai `POST /onboarding/complete` berhasil. Tidak ada
draft/resumeStep atau penyimpanan setiap langkah. Onboarding tetap menerima
baseVersions profil/latihan; key `userPreferences` dari `/me` boleh ikut terkirim
namun **tidak dicek/ditulis** oleh complete. Respons complete juga mengembalikan
preferensi area dan versinya yang sedang tersimpan. Tidak mengubah status
akun lama yang sudah complete berdasarkan kelengkapan nutrisi opsional.

Sesi secure storage, bahasa dan tema tetap boleh disimpan lokal. Tidak ada cache
domain disk, timer sync/outbox baru, fallback akun offline, atau recovery khusus.
Data/outbox lama belum terkirim **tidak dihapus** oleh perubahan backend ini.

### Submit onboarding pertama

POST `/onboarding/complete`, Bearer JWT dan Idempotency-Key UUID. Contoh akun
baru; untuk akun yang sudah memiliki data, gunakan versi dari /me:

```json
{
  "baseVersions": { "profile": "0", "trainingPreferences": "0" },
  "profile": {
    "ageYears": 25, "goal": "bulk", "dailyActivity": "light",
    "trainingFrequency": 3, "sessionMinutes": 45,
    "programSource": "app", "focusAreas": ["chest", "back"],
    "motivationEnabled": true, "motivationReason": "health",
    "weightKg": 70, "heightCm": 175, "formulaSex": "male",
    "gender": "prefer_not_to_say"
  },
  "trainingPreferences": {
    "mode": "gym", "equipment": ["dumbbell", "bench"], "noEquipment": false
  }
}
```

Backend menyimpan profil/preferensi latihan dan menandai setupCompleted true
dalam satu transaksi. Jangan kirim setupCompleted sendiri. Respons HTTP 200
berisi operationId, setupCompleted, profile, trainingPreferences, userPreferences,
versions dan nutritionTargets. Gunakan respons langsung, jangan submit jawaban
yang sama lagi melalui sync/push.

Core final wajib: ageYears 1–150, goal bulk/cut/maintenance (maintain diterima
sebagai alias), dailyActivity light/moderate/vigorous, frekuensi 1–7, durasi
10–180 menit, programSource app/custom, motivationEnabled boolean dan
motivationReason nonkosong <=80 karakter. Source app wajib memilih focusAreas
1–4 area spesifik leg/chest/back/arm atau ["full"] saja. Source custom boleh
[] atau tidak mengirim fokus. Request focus string lama tetap diterima selama
transisi; aturan lengkap dan kompatibilitas ada di bagian multi-pilih di bawah.
Berat, tinggi, formulaSex, gender dan konteks/kemampuan tambahan bersifat
opsional; tidak dikarang jika pengguna belum memberikannya. No equipment harus
eksplisit dengan noEquipment true dan array alat kosong.

Complete bukan editor: key baru setelah sudah complete →409
ONBOARDING_ALREADY_COMPLETED. Retry key/body sukses yang sama mengembalikan
hasil awal. Konflik versi → baca /me dan tinjau perubahan, jangan menimpa diam-diam.

### Rekomendasi dan kebutuhan nutrisi

Ketika setupCompleted false, mobile tidak meminta GET /programs/recommendations
atau GET /nutrition/targets. Widget menampilkan ajakan Lengkapi setup, bukan
program demo, hasil personal lama atau angka nol buatan.

Setelah complete, ambil rekomendasi saat fitur memerlukannya. Program tetap
mengikuti mode/alat/fokus/durasi, data/kemampuan pengguna dan guard domain yang
sudah ada; bisa tidak ada program cocok. nutritionTargets sudah ada pada respons
complete/PATCH /me, jadi tidak perlu langsung GET lagi. Formula goal bulk/cut/
maintenance serta guard usia/kesehatan tetap berjalan di backend; mobile tidak
menambahkan surplus/defisit kedua kali. Setup true tidak menjamin estimasi siap:
jika input nutrisi belum memadai, tampilkan status belum tersedia, bukan null
sebagai nol. Pembatasan request sebelum setup adalah tanggung jawab mobile,
bukan endpoint SETUP_REQUIRED baru.

## 4. Editor profil dan preferensi: satu PATCH

Gunakan data `/me` di memori saat membuka editor. Mengetik, batal, atau Simpan
tanpa perubahan tidak memerlukan request. Contoh saat benar-benar berubah:

```http
PATCH /api/v1/me
```

```json
{
  "baseVersions": { "profile": "1", "trainingPreferences": "1", "userPreferences": "0" },
  "profile": { "weightKg": 72, "trainingContext": { "recoveryStatus": "tired" } },
  "trainingPreferences": { "equipment": ["dumbbell", "bench"], "noEquipment": false },
  "userPreferences": { "placesArea": "Jakarta Selatan" }
}
```

Hanya sertakan base version **persis untuk resource yang berubah**. Jika hanya
berat berubah, kirim profile dan baseVersions.profile saja. Data profil,
preferensi latihan dan area yang dikirim disimpan satu transaksi. Alat
divalidasi setelah merge, harus aktif dan mendukung mode; duplikasi ditolak.
`noEquipment` harus konsisten dengan array alat.

Respons HTTP 200:

```json
{
  "setupCompleted": true,
  "profile": { "weightKg": 72, "version": "2", "updatedAt": "2026-10-20T00:00:00.000Z" },
  "trainingPreferences": { "mode": "gym", "equipment": ["dumbbell", "bench"], "noEquipment": false, "version": "2", "updatedAt": "2026-10-20T00:00:00.000Z" },
  "userPreferences": { "placesArea": "Jakarta Selatan", "version": "1", "updatedAt": "2026-10-20T00:00:00.000Z" },
  "versions": { "profile": "2", "trainingPreferences": "2", "userPreferences": "1" },
  "nutritionTargets": { "profileVersion": "2", "estimate": null }
}
```

Contoh di atas **dipotong**: respons nyata menyertakan seluruh field profil dan
kontrak nutritionTargets lengkap, bukan selalu estimate null. Profile update
menyimpan snapshot nutrisi untuk versi profil baru. Jika hanya preferences yang
berubah, versi profil dan snapshot nutrisi tidak ikut dinaikkan. Target yang
belum siap tetap nullable sesuai formula/guard usia/kesehatan yang sudah ada.

`trainingContext` merge per kunci; null menghapus seluruh konteks. Gender,
formulaSex, kemampuan, exclusions, metadata dan boolean tidak diedit tetap
dipertahankan. Gender tidak mengarang formulaSex/kemampuan. `setupCompleted`
server-owned, **ditolak** dalam body patch; tidak diturunkan menjadi false.
Editor profil/latihan berlaku setelah finalisasi pertama (`ONBOARDING_NOT_COMPLETED`
jika belum); area boleh disimpan independen tanpa menyimpan draft wizard.

### Multi-pilih target otot (22 Oktober 2026)

Field kanonis final adalah **`profile.focusAreas: string[]`**. Gunakan ini untuk
checkbox setup dan editor; jangan membuat request simpan per checkbox. Tidak ada
endpoint baru: GET /me, POST /onboarding/complete, PATCH /me dan GET
/programs/recommendations tetap dipakai. Profil yang belum ada tetap null;
membaca akun tidak membuat profil/array default di database.

- Nilai: full (seluruh tubuh), leg (kaki), chest (dada), back (punggung), arm
  (lengan). Pilih 1–4 area spesifik atau ["full"]. full eksklusif.
- Duplikasi, nilai/tipe lain dan null ditolak400. Respons selalu berurutan
  full → leg → chest → back → arm; urutan bukan prioritas pengguna.
- Source app wajib nonkosong; source custom boleh kosong. Onboarding tetap
  wajib mengirim seluruh core profile dan trainingPreferences, bukan hanya fokus.
- PATCH tidak mengirim field → pilihan tetap. [] → kosongkan, valid hanya jika
  programSource hasil gabungan adalah custom. Mengubah ke app tanpa pilihan
  valid →400 FOCUS_REQUIRED. Mengubah source dan fokus boleh dalam satu PATCH.
- Akun legacy completed yang fokusnya belum valid tetap dapat mengedit field
  lain tanpa reset setup; edit source/fokus wajib memenuhi aturan baru.

Contoh PATCH dengan Bearer JWT dan Idempotency-Key UUID, memakai versi dari /me:

```json
{
  "baseVersions": { "profile": "7" },
  "profile": { "focusAreas": ["chest", "back"] }
}
```

Respons ACK memuat seluruh profil kanonis, versions, preferensi dan
nutritionTargets seperti PATCH biasa. Potongan profil yang relevan:

```json
{
  "profile": {
    "programSource": "app",
    "focusAreas": ["chest", "back"],
    "focus": null,
    "version": "8"
  }
}
```

Gunakan ACK langsung; tidak perlu GET /me tambahan. Stale version →409
VERSION_CONFLICT; semua pilihan/resource tetap tidak berubah jika validasi,
konflik atau transaksi gagal. Retry setelah timeout wajib memakai key, versi,
body dan urutan array yang sama; hasil sukses pertama diulang tanpa write baru.
Urutan array tidak menyatakan prioritas, tetapi perubahan urutan request tetap
termasuk perubahan body untuk pemeriksaan idempotency.

Kompatibilitas:

- Fokus string lama valid dipetakan ke singleton, misalnya chest → ["chest"].
  Kosong/tidak dikenal → []; tidak ditebak menjadi full body, tidak mereset akun.
- Response focus lama adalah nilai tunggal bila array satu elemen; null bila
  multi-pilih/kosong. Klien lama tidak bisa menampilkan multi-pilih secara utuh;
  jangan membaca null sebagai bukti pengguna belum setup.
- Request focus lama yang eksplisit mengganti seluruh pilihan menjadi singleton
  (atau mengosongkan bila null dan source custom). Jika focus dan focusAreas
  dikirim bersama, keduanya harus singleton yang sama, atau null dengan [].
  Konflik ditolak400, bukan dipilih salah satu diam-diam. Untuk multi-pilih,
  **kirim focusAreas saja**, jangan ikut mengirim focus:null dari respons.
- Omit keduanya mempertahankan pilihan pada PATCH dan legacy sync upsert.
  Sync lama masih punya full-replacement semantics untuk field profil lama lain;
  jangan gunakan sync/push sebagai request simpan kedua setelah API online.
- Receipt sukses sebelum upgrade tidak ditulis ulang; replay dapat belum punya
  focusAreas. Pada ACK lama saja, map focus yang dikenal menjadi singleton atau
  [] bila tidak dikenal. GET /me normal berikutnya memberikan array kanonis.
- Snapshot/history workout, program buatan, sync history dan receipt lama tidak
  diubah oleh migrasi. Tidak ada penghitungan ulang hasil workout lama.

Rekomendasi:

- preferences.focusAreas menjadi input kanonis. Katalog program tetap mempunyai
  focus tunggal; kandidat memakai OR, misalnya chest **atau** back.
- Kemampuan, mode, alat, konteks kesehatan, usia, dan estimasi durasi tetap
  difilter seperti sebelumnya. Tidak ada full-body fallback otomatis.
- programs adalah daftar alternatif unik yang diselang-seling antar fokus.
  **weeklyPlan** adalah saran sessionNumber/programId/focus, maksimal sejumlah
  personalization.suggestedWeeklySessions yang sudah dibatasi kemampuan.
  Ini bukan jadwal yang disimpan dan bukan tambahan hari/set/repetisi.
  Program tidak digandakan untuk memenuhi slot; jika kandidat kurang, saran
  dapat lebih pendek. Frekuensi tidak otomatis naik karena banyak fokus.
- **focusCoverage**: requested = pilihan; available = punya kandidat setelah
  semua filter; unavailable = tidak punya kandidat; scheduled = masuk weeklyPlan;
  unscheduled = belum masuk weeklyPlan (termasuk kandidat yang tidak tersedia
  atau slot tidak cukup); unfilledSessions = slot saran yang belum terisi.
  Urutan kanonis dipakai untuk tie-break, bukan prioritas checkbox. Coverage
  berdasarkan tag katalog, bukan jaminan fisiologis semua otot telah dilatih.
- Jika semua kandidat tersaring, programs/weeklyPlan kosong dengan reason domain
  yang sudah ada dan coverage yang jujur. Jika tidak ada fokus sah sama sekali,
  rekomendasi →409 PREFERENCES_REQUIRED; pengguna perlu memilih fokus, bukan
  menerima target buatan. setupCompleted=false tetap tidak memicu request dari mobile.
- Fokus tidak menjadi pengali kalori/protein. Snapshot nutrisi mengikuti versi
  profil baru, tetapi input/fokus saja tidak mengubah angka formula nutrisi.

Rollout: migrasi0021 dan source yang memuat `capabilities.multiMuscleFocus:true`
harus tersedia sebelum frontend mengaktifkan checkbox. Pengguna telah deploy
source terbaru; migrasi0021 berhasil diterapkan pada database Neon yang
dikonfigurasi project pada22 Oktober2026 setelah persetujuan perbaikan /me.
Query profil lewat koneksi runtime sudah berhasil. Uji login/token/me dengan
akun mobile nyata tetap perlu dikonfirmasi; jangan menambah request /meta pada
startup mobile. Lihat [hasil perbaikan /me](backend-me-500-follow-up.md).

### Rekomendasi v3: pembagian sesi dan variasi (23 Oktober 2026)

- `personalization.algorithmVersion` menjadi `"3"`. Batas frekuensi adalah
  beginner/intermediate 3, advanced 4, dan kembali latihan setelah jeda panjang 2.
  Frekuensi saran tidak melebihi permintaan pengguna. Konteks/guard lain tetap berlaku.
- Setiap fokus yang tersedia mendapat giliran sebelum fokus yang sama diulang.
  Jika slot lebih sedikit daripada fokus, prioritas memakai jumlah penyelesaian
  rekomendasi paling sedikit dalam histori terbaru, lalu yang paling lama/tidak
  pernah selesai, lalu urutan kanonis. Jangan menyembunyikan `unscheduled`.
- Tersedia 29 template baru berisi 3–4 latihan; 12 template lama dipertahankan.
  `recommendationTier` = `standard` untuk minimal 3 latihan total, `compact` bila
  kurang. Standard diprioritaskan, lalu variasi yang lebih jarang/lebih lama dipakai.
  Ini bukan sertifikasi bahwa seluruh otot terlatih atau semua pengguna cocok.
- Render sesi dari **weeklyPlan**, resolve `programId` terhadap **programs**;
  jangan memakai `programs.take(frequency)` atau menganggap semua alternatif
  sebagai sesi wajib. Daftar program dan rencana tidak selalu berurutan sama.
- Mobile perlu mengumpulkan pilihan **trainingLevel** eksplisit:
  `beginner`, `intermediate`, atau `advanced`, melalui profil onboarding/PATCH /me
  yang sudah ada. Tetap opsional untuk kompatibilitas; jangan kirim pilihan
  tebakan/default sebagai jawaban pengguna. Bila kosong, backend memakai dosis
  konservatif dan mengembalikan `trainingLevelSource: "CONSERVATIVE_DEFAULT"`,
  `missingProfileFields: ["trainingLevel"]`; profil di DB tetap null.
- Setelah workout rekomendasi berhasil disimpan final, invalidasi cache
  rekomendasi di memori dan refresh ketika layar terkait diakses lagi. Tidak ada
  polling/startup request tambahan. Pembagian deterministik, bukan acak setiap buka.
- Histori rotasi dibatasi 20 workout selesai nondeleted dalam 30 hari, mode sama;
  hanya source recommended dan ID katalog dikenal yang dihitung. Manual/custom
  tidak dianggap penyelesaian rekomendasi. Template historis nonaktif tetap dapat
  memberi kredit fokus, tetapi tidak ditawarkan kembali.
- `weeklyPlan` tetap saran hingga N sesi berikutnya, bukan kalender tetap atau
  kuota mingguan yang dikurangi workout sebelumnya. Tidak menambah hari paksa,
  menggandakan ID, atau menggabungkan seluruh program demi mengisi semua fokus.

Contoh potongan respons untuk tiga fokus dengan tiga sesi dan level belum diisi:

```json
{
  "personalization": {
    "algorithmVersion": "3",
    "trainingLevel": "beginner",
    "trainingLevelSource": "CONSERVATIVE_DEFAULT",
    "missingProfileFields": ["trainingLevel"],
    "requestedWeeklySessions": 3,
    "suggestedWeeklySessions": 3
  },
  "weeklyPlan": [
    { "sessionNumber": 1, "programId": "app-gym-leg-a-v2", "focus": "leg" },
    { "sessionNumber": 2, "programId": "app-gym-chest-a-v2", "focus": "chest" },
    { "sessionNumber": 3, "programId": "app-gym-back-a-v2", "focus": "back" }
  ]
}
```

ID aktual bergantung alat, kemampuan, konteks, durasi, dan histori; contoh ini
bukan hardcode untuk mobile. Capability hanya dicek operasional saat rollout,
bukan menambah request /meta pada startup.

## 5. Program custom dan exercise

Create exercise: `POST /exercises/custom` dengan `id` dan data
`{mode, name, defaultSets, defaultReps}`. Mode `gym`/`calisthenics`, sets 1–10,
reps 1–100. Mode/ID exercise stabil; mode tidak bisa diganti setelah dibuat.
ID katalog tidak boleh dibayangi ID exercise buatan.

Contoh POST `/exercises/custom` (HTTP 201 → `{item}`):

```json
{
  "id": "exercise-uuid",
  "data": { "mode": "gym", "name": "Latihan saya", "defaultSets": 2, "defaultReps": 8 }
}
```

Contoh PATCH `/exercises/custom/exercise-uuid`:

```json
{ "baseVersion": "1", "changes": { "name": "Nama baru", "defaultReps": 10 } }
```

DELETE resource memakai `{ "baseVersion": "<versi terakhir>" }` serta key baru.

Simpan program bersama exercise baru yang dibutuhkan, dalam **satu transaksi**:

```json
{
  "id": "program-uuid",
  "data": {
    "mode": "gym", "name": "Program saya", "durationMinutes": 30, "weekday": 2,
    "exercisePrescriptions": [
      { "id": "exercise-uuid", "idLabel": "Latihan saya", "enLabel": "My exercise", "requirements": [[]], "sets": 2, "reps": 8, "targetWeightKg": null }
    ]
  },
  "newExercises": [
    { "id": "exercise-uuid", "data": { "mode": "gym", "name": "Latihan saya", "defaultSets": 2, "defaultReps": 8 } }
  ]
}
```

POST `/programs/custom` → `{item, exercises}`. PATCH program menerima
`{baseVersion, changes, newExercises?}` dan mengembalikan exercise baru juga.
Jika memakai newExercises saat update, sertakan exercisePrescriptions baru.
Gagal salah satu validasi/slot jadwal → semuanya rollback, tidak menyisakan
exercise yatim akibat transaksi gagal.

Durasi 10–180 menit, 1–12 prescription unik, weekday ISO Senin=1..Minggu=7 atau
null (tidak dijadwalkan). Satu slot per akun/mode/weekday; bentrok →409.
Exercise harus dari katalog aktif atau akun sendiri, dengan mode cocok.
Server mengkanonisasi label/requirements, bukan percaya provenance client;
exercise buatan tidak memiliki persyaratan alat terverifikasi dan memakai `[[]]`.
Prescription sets/reps/beban tetap input pengguna, bukan rekomendasi medis.
Edit nama saja tidak menghitung ulang snapshot prescription lama dari katalog.

GET koleksi program/exercise/draft: `?limit=25&cursor=...`, maksimum 100,
respons `{items, nextCursor}`. Program/exercise boleh `mode=gym|calisthenics`.
Cursor signed, terikat akun/resource/filter; jangan dipakai lintas akun/filter.
Urutan berdasarkan ID, bukan updatedAt. Refresh list untuk melihat insert yang
urutannya sebelum cursor. GET detail mengembalikan `{item}`. Tidak perlu GET
katalog lagi setelah setiap ketikan/pilihan atau setelah sukses menyimpan.

## 6. Workout: hanya simpan setelah selesai

Kontrak final workout sudah tercakup di bagian ini; frontend tidak perlu memakai
rancangan workout dari dokumen sebelumnya atau membuka handoff terpisah.

Keputusan pengguna terbaru menggantikan rancangan start/resume sebelumnya:
**tidak ada request saat Mulai, menyelesaikan set, atau membatalkan latihan**.
Program/prescription dan progres latihan sementara hanya di memori mobile.
Backend baru menyimpan ketika pengguna menekan **Selesai latihan**.

```http
POST /api/v1/workouts
Authorization: Bearer <JWT>
Content-Type: application/json
Idempotency-Key: <UUID untuk submit hasil akhir>
```

```json
{
  "id": "workout-uuid",
  "source": "custom",
  "programId": "program-uuid",
  "mode": "gym",
  "startedAt": "2026-10-20T07:00:00+07:00",
  "finishedAt": "2026-10-20T07:30:00+07:00",
  "recordedOn": "2026-10-20",
  "exerciseSnapshot": [
    { "id": "exercise-uuid", "idLabel": "Latihan saya", "enLabel": "My exercise", "requirements": [[]], "sets": 2, "reps": 8, "targetWeightKg": null }
  ],
  "setLog": [
    { "exerciseId": "exercise-uuid", "setNumber": 1, "completed": true, "reps": 8, "weightKg": 5 },
    { "exerciseId": "exercise-uuid", "setNumber": 2, "completed": true, "reps": 7, "weightKg": 5 }
  ],
  "note": "Catatan opsional"
}
```

`source` adalah `custom`, `recommended`, atau `manual`. Custom/recommended
wajib mengirim programId dengan mode cocok: custom harus milik akun sendiri,
recommended harus ID katalog program. Untuk catatan manual, source manual dan
**hilangkan programId**. Endpoint manual terpisah tidak diperlukan.
Contoh di atas tetap format workout dari program; untuk manual baru, lihat
format bebas mode berikut. Jangan kirim mode profil sebagai pengganti mode exercise.

Server menyimpan **status completed**; field status tidak boleh dikirim client.
HTTP 201 baru mengembalikan `{item,exercises}`. Item berisi version `"1"`, snapshot
dan seluruh setLog; exercises berisi hanya gerakan baru kanonis yang dibuat oleh
submit itu, atau array kosong jika tidak ada. Setiap exercise memiliki version
string dan updatedAt. Penyimpanan row, event sync, serta receipt satu transaksi.
Retry key/body sama tidak menggandakan histori. Sukses hanya setelah ACK server.

Receipt sukses dari backend sebelum pembaruan ini tetap direplay persis; respons
lama tersebut dapat hanya memiliki item. Mobile boleh memperlakukan exercises
yang tidak ada sebagai array kosong pada replay lama, bukan meminta pendaftaran
gerakan atau membuat workout baru.

### Manual baru: bebas mode profil, snapshot/setLog beridentitas mode

- POST /workouts, source manual, **tanpa top-level mode/programId**. Semua item
  exerciseSnapshot wajib mempunyai mode gym/calisthenics; setiap entri setLog
  wajib mempunyai exerciseMode yang sama dengan referensi snapshot.
- Server menurunkan mode sesi gym/calisthenics/mixed dari exercise, bukan profil.
  Identitas gerakan = (mode,id), identitas set = (exerciseMode,exerciseId,setNumber).
  ID katalog sama pada dua mode tidak boleh digabung; ID+mode sama tetap unik.
- Katalog publik dan GET /exercises/custom tanpa mode mencakup kedua mode.
  Gerakan akun tetap terikat ownership dan pagination; ikuti nextCursor sampai null.
- Default kartu manual satu set adalah perilaku mobile; backend menerima1–10
  dan tidak menggantinya dengan default katalog. Reps/beban tiap set tetap utuh.
- newExercises manual tetap atomik, tetapi mode setiap deklarasi harus cocok
  dengan **exercise referensinya**, bukan mode keseluruhan sesi. Klasifikasi
  gerakan baru harus eksplisit, tidak ditebak dari profil/nama.
- Manual format lama (top-level mode dan tanpa mode per item/log) masih diterima.
  Jangan campur format. Custom/recommended tetap memakai satu mode dan programId.
- Respons item.mode bisa mixed; histori lama tetap bentuk semula. GET /workouts
  menerima filter mode persis (gym/calisthenics/mixed); tanpa filter mencakup
  semuanya. Kalender/dashboard/statistik menghitung mixed sekali, bukan dua sesi.
- Pembaca mobile termasuk sync/snapshot harus siap mode baru sebelum data mixed
  dibuat. Format eksplisit baru tidak boleh ditulis via legacy sync/push/demo
  import; hanya POST /workouts yang memverifikasi referensi/ownership kanonis.
- Memerlukan migrasi0023 dan deploy capability manualWorkoutFreeMode. Detail
  lengkap dan status aktual: [kontrak bebas mode](frontend-follow-up-record-workout-free-mode.md).

### Gerakan baru pada catatan manual: satu submit atomik

Untuk **source manual saja**, tambahkan field opsional `newExercises` pada body
POST /workouts. Tidak ada request pendahuluan ke POST /exercises/custom. Semua
isian dan ID tetap di memori sampai pengguna menekan Selesai/Simpan hasil final.

Contoh **format manual lama bermode tunggal** yang tetap valid (generate UUID
sendiri). Untuk implementasi Record Workout baru, gunakan contoh bebas mode pada
dokumen di atas; jangan menyalin top-level mode ini ke submit campuran:

```json
{
  "id": "workout-9f4e0288-83c2-49ca-8f82-109050b0b4cb",
  "source": "manual",
  "mode": "gym",
  "startedAt": "2026-10-21T07:00:00+07:00",
  "finishedAt": "2026-10-21T07:30:00+07:00",
  "recordedOn": "2026-10-21",
  "exerciseSnapshot": [
    {
      "id": "user-exercise-b3e51055-609b-4380-9036-e029c398834a",
      "idLabel": "Gerakan saya", "enLabel": "My exercise", "requirements": [[]],
      "sets": 3, "reps": 10, "targetWeightKg": null
    }
  ],
  "setLog": [
    {
      "exerciseId": "user-exercise-b3e51055-609b-4380-9036-e029c398834a",
      "setNumber": 1, "completed": true, "reps": 10, "weightKg": 5
    }
  ],
  "newExercises": [
    {
      "id": "user-exercise-b3e51055-609b-4380-9036-e029c398834a",
      "data": { "name": "Gerakan saya", "mode": "gym", "defaultSets": 3, "defaultReps": 10 }
    }
  ]
}
```

Aturan kontrak:

- newExercises opsional, maksimal 12, ID unik. Source custom/recommended menolak
  field ini, termasuk array kosong. Source manual tetap tidak mengirim programId.
- Setiap gerakan baru **wajib direferensikan** oleh exerciseSnapshot dan mempunyai
  mode sama dengan referensi exercise. Pada format lama, ini juga sama dengan
  mode workout. Semua prescription dan set log tetap divalidasi.
- Format ID sama dengan resource exercise: 1–255 karakter, diawali huruf/angka,
  selanjutnya huruf/angka atau `_`, `.`, `:`, `-`. `user-exercise-<UUID>` diterima;
  prefix tersebut bukan syarat wajib. Default sets 1–10, reps 1–100, nama
  nonkosong maksimum80 karakter dan tanpa karakter kontrol.
- ID yang sudah ada di akun sendiri, termasuk tombstone, atau berbenturan ID
  katalog apa pun menghasilkan409 RESOURCE_ID_REUSE. Jangan memakai field ini
  untuk mengedit/menghidupkan lagi gerakan lama. Gerakan yang sudah tersimpan
  cukup direferensikan dalam snapshot, tanpa dimasukkan ke newExercises.
- ID private akun lain tidak menjadi referensi yang sah. Namespace ID custom
  terikat akun: ID sama yang dibuat eksplisit untuk akun sendiri tidak membaca
  atau menimpa data akun lain.
- Name dan default disimpan sebagai exercise milik pengguna, bukan verifikasi
  alat/teknik. Label snapshot dikanonisasi dari nama tersimpan; requirements
  exercise buatan adalah `[[]]`, bukan klaim alat terverifikasi. Default exercise
  tidak mengganti target sets/reps pada snapshot yang sudah dikirim.
- Exercise baru, workout, event stream dan satu receipt respons penuh disimpan
  dalam **satu transaksi**. Gagal membuat salah satu gerakan/workout atau gagal
  validasi →rollback semuanya, termasuk event, counter versi dan receipt.
- Respons exercises mengikuti urutan newExercises, hanya berisi gerakan baru
  tersebut. Mobile menggabungkannya ke koleksi exercise di memori dan memakai
  item untuk histori, tanpa GET tambahan.
- Jika respons terputus setelah commit, retry dengan key, ID, dan body sama
  mengembalikan receipt `{item,exercises}` awal tanpa konflik ID hasil commit
  sendiri atau duplikasi data. Ubah payload dengan key sukses yang sama →409
  IDEMPOTENCY_KEY_REUSE; jangan otomatis membuat ID/key baru saat hasil belum pasti.
- Payload lama tanpa newExercises tetap diterima. Penambahan newExercises sendiri
  tidak memerlukan DDL; revisi bebas mode23 Oktober memerlukan migrasi0023.
  Tidak ada env/dependensi baru, endpoint tambahan, resume atau autosave.

### Histori tetap independen

Untuk metrics26 Oktober, `resultMetrics` server-owned dikembalikan bersama item
POST/GET/list dan tidak dihitung ulang dari katalog/profil pada read. Nilai lama
tetap null/absent; receipt lama tetap direplay persis. Program/manual mendukung
trackingType duration dengan repsnull, targetDurationSeconds dan actual
setLog.durationSeconds yang terpisah; lihat kontrak di atas untuk batas lengkap.
Timestamp manual lama bukan bukti durasi. sessionTiming harus eksplisit untuk
durasi sesi baru; tanpanya durasi tetap unknown. Metrics2 baru tidak mempunyai
energy dan tidak menghitung kalori workout. Abaikan energy pada metrics1 historis.
Pemetaan primary/secondary hanya dari referensi completed yang kanonis, bukan
movementTags/nama/fokus. Jangan menampilkan volume atau waktu parsial sebagai
total lengkap. Statistik durationMinutes/reportedReps/reportedExternalVolumeKg
sekarang dapat null, dengan counter missing dan hold time terpisah.

Kirim snapshot prescription yang benar-benar digunakan dari memori mobile,
jangan mengambil ulang program/rekomendasi untuk membentuk histori setelah
latihan. Backend memvalidasi ID/mode/ownership dan label/requirements, tetapi
tidak mengganti sets/reps/beban snapshot dengan program terkini atau menghitung
ulang rekomendasi. Ini catatan user-reported, bukan bukti program pernah
direkomendasikan. Referensi katalog nonaktif atau exercise/program milik akun
yang sudah soft-deleted masih dapat menjadi rujukan historis setelah latihan.
Exercise yang tidak dikenal atau milik akun lain tetap ditolak.

1–12 prescription unik; setLog maksimum120 dan setiap kunci exerciseId/setNumber
unik pada format lama, atau exerciseMode/exerciseId/setNumber pada manual baru,
serta harus merujuk prescription. `finishedAt >= startedAt`; recordedOn
adalah tanggal lokal mulai latihan (>=1900-01-01), maksimal selisih satu hari
dari UTC start day. Note tersimpan di legacyMetadata.note, source di
legacyMetadata.source. Setelah tersimpan, snapshot tidak bisa diedit/reopen;
DELETE hanya tombstone, bukan mengubah isi histori.

Endpoint `/workouts/active`, `/workouts/manual`, `/workouts/{id}/sets`,
`/workouts/{id}/complete` dan `/workouts/{id}/abort` sudah dihapus dari source
API langsung. Dashboard tidak lagi mengembalikan activeWorkout.

Jika aplikasi ditutup sebelum submit, progres memori bisa hilang. Jika pengguna
membatalkan, tidak ada workout baru yang disimpan. Jika submit timeout, pertahankan
body/key di memori untuk retry yang sama; jangan otomatis kirim dengan ID baru.
Tidak ada resume progres server, draft workout, atau recovery lintas restart.

GET histori tetap `/workouts?from=...&to=...&limit=25&cursor=...` dan detail
`GET /workouts/{id}`. Data/sync lama tidak dihapus: GET/rekap legacy masih bisa
memuat status active/aborted dari klien lama, tetapi API baru tidak menciptakannya
atau memutasi progresnya. Penyesuaian protokol legacy tidak dilakukan di sini.

## 7. Favorit tempat

GET `/places` sekarang menambah `favoriteVersion` (termasuk versi tombstone),
terpisah dari `version` katalog tempat. PUT/DELETE `/places/{id}/favorite` memakai
`{baseVersion: favoriteVersion}` → `{placeId,isFavorite,favoriteVersion}`.
Tambah memerlukan tempat aktif; hapus tempat lama tidak bergantung katalog aktif.
Hanya satu tempat yang berubah, bukan seluruh daftar; re-add memakai versi
tombstone, bukan otomatis 0. Same-state write tidak menaikkan versi.

## 8. Draft sosial, ringkasan dan error

Draft privat memakai data `{body,metadata}`: body nonkosong <=2000 karakter,
metadata JSON nullable. CRUD draft **tidak memublikasikan**. Untuk publikasi tetap
gunakan POST `/social/posts` dengan `postId`, `publish:true`, `authorLabel`, `body`,
persetujuan pengguna dan feature flag yang sudah ada. Penghapusan/report tetap
endpoint lama; tidak ada auto-publish setelah koneksi pulih.

Contoh POST `/social/drafts`:

```json
{
  "id": "draft-uuid",
  "data": { "body": "Catatan latihan yang masih privat", "metadata": null }
}
```

Respons create/patch/detail `{item}`; list `{items,nextCursor}`. PATCH memakai
baseVersion dan changes, DELETE memakai baseVersion seperti resource lain.
Draft tidak otomatis dihapus atau dipublikasikan ketika dibuat/diedit.

Kontrak komunitas yang tetap dipakai:

- GET `/social/posts?limit=20&cursor=...`: feed `{items,nextCursor}`, limit maksimal
  50; bukan daftar draft akun.
- POST `/social/posts`: body `{postId, publish:true, authorLabel, body}`. postId
  UUID dipertahankan saat retry body yang sama; HTTP 201 mengembalikan postId,
  publishedAt, duplicate. Ini kontrak idempotensi lama berbasis postId, bukan
  envelope `{id,data}` atau keharusan Idempotency-Key baru.
- DELETE `/social/posts?postId=<UUID>`: hapus posting sendiri, respons
  `{status:"deleted"}`; tidak memakai baseVersion resource baru.
- POST `/social/reports`: `{postId, reason, details?}` →HTTP 202
  `{status:"received",duplicate}`. Reason spam/harassment/unsafe_content/privacy/
  other; details nullable <=1000 karakter. Tidak melaporkan posting sendiri.
- Feed/publikasi mengikuti feature flag backend; SOCIAL_NOT_ENABLED bukan alasan
  mengarang feed sukses. Tidak ada foto, like, komentar, atau auto-publish baru.

Penghapusan akun tetap memakai POST `/account/deletion-requests` **tanpa body
dan query**, lalu GET pada path sama untuk status. HTTP 202 berarti akun
dinonaktifkan dan penghapusan dijadwalkan setelah 7 hari, bukan sudah terhapus
fisik. Guard inactive tetap menahan API privat biasa. Status deletion dapat
dibaca dengan JWT yang masih valid sesuai kontrak; tidak ada endpoint recovery
publik atau izin memperpanjang akses setelah token/provider sudah tidak valid.
Tidak ada worker deletion production yang dijalankan oleh perubahan ini.

Dashboard mengambil jadwal custom hari tersebut, workoutDays dan
target nutrisi, tanpa mengambil seluruh histori atau memanggil rekomendasi.
Schedule mengembalikan `weeklyPrograms`, `workoutDays` serta konvensi weekday.
Statistics mengembalikan agregat SQL `workoutDays`, `totals`, warnings:
completed/aborted workouts, durasi, completedSets, reportedReps,
reportedExternalVolumeKg dan setsMissingLoad. Volume hanya reps × beban eksternal
yang dilaporkan, bukan estimasi bodyweight/kekuatan atau kalori terbakar.
Rentang from<=to dengan selisih maksimal 366 hari; rekap tidak mengirim semua log.

Contoh error (ID ilustrasi):

```json
{
  "error": {
    "code": "VERSION_CONFLICT",
    "message": "Data changed; refresh before saving",
    "details": { "currentVersion": "2" }
  },
  "requestId": "request-ilustrasi"
}
```

400 validasi/domain; 401 refresh JWT terbatas; 403 inactive jangan loop refresh;
404 resource tidak ada/bukan milik akun; 409 stale version/key/slot jadwal
conflict; 413 ukuran; 415 MIME; 429 hormati Retry-After; 500/503 jangan dianggap
write pasti gagal. Pertahankan isian/key di memori untuk retry yang sama. Setelah
restart, baca state server lewat alur normal; tidak ada janji exactly-once atau
recovery form/key lintas restart, dan jangan otomatis resend dengan ID baru.

## 9. Verifikasi dan rollout

Uji menggunakan PGlite serta identitas/JWKS sintetis, memblokir koneksi DB/Auth
production. Cakupan: auth/ownership, isolasi akun, stale versions, duplikasi dan
cross-operation key reuse, rollback profil/nutrisi/preferences maupun program/
exercise baru, runtime grants terbatas, histori immutable, optional nutrition,
profil legacy complete, favorite tombstones, cursor binding, submit workout final-only,
serta agregat berdasarkan data akun. Ini bukan simulasi race multi-koneksi
PostgreSQL; transaksi memakai urutan lock akun/sync-state yang sama dengan sync
lama dan unique constraints untuk slot jadwal; constraint/status sesi aktif lama
tetap ada demi kompatibilitas, bukan alur start/resume baru.

Pemeriksaan Vercel read-only pada 20 Oktober 2026:

- `/api/v1/meta` masih metadata lama, tanpa capability online baru.
- GET `/api/v1/exercises/custom` →404.
- GET `/api/v1/dashboard?date=2026-10-20` →404.
- OPTIONS 204 sendiri **bukan bukti** route/domain contract sudah tersedia.

Pemeriksaan metadata Vercel read-only pada **21 Oktober 2026**:

- `atomicAccountPatch`, `onlineResourceApi`, dan `completedWorkoutSubmission`
  sudah true pada production. Catatan404 tanggal20 di atas adalah riwayat audit,
  bukan status terkini endpoint lama.
- Capability **manualWorkoutAtomicExercises belum ada** pada metadata production.
  Dukungan gerakan baru atomik belum dikonfirmasi pada deployment tersebut.
- Tidak ada uji JWT akun asli atau write data personal production dalam pekerjaan
  ini. Capability saja juga bukan bukti seluruh kontrak authenticated sudah diuji.

Pemeriksaan metadata read-only awal **22 Oktober 2026**, GET
`https://musmove-backend.vercel.app/api/v1/meta` →200:

- `manualWorkoutAtomicExercises` sekarang true; ketiadaannya pada21 Oktober
  di atas adalah riwayat, bukan status metadata saat ini.
- **multiMuscleFocus belum ada**. Kontrak multi-pilih belum dikonfirmasi pada
  deployment tujuan; jangan mengaktifkan checkbox hanya berdasarkan source lokal.
- Hanya metadata publik yang dibaca. Tidak ada write personal, migrasi cloud,
  push/deploy atau uji JWT akun production oleh pekerjaan ini.

Pembaruan berikutnya pada22 Oktober2026: metadata production sudah memuat
multiMuscleFocus dan nativeAuthNoCallback. Setelah laporan /me500 dan persetujuan
pengguna, migrasi0021 diterapkan ke database Neon yang dikonfigurasi project.
Preflight memastikan koneksi runtime/admin menuju target yang sama dan hanya
0021 yang pending; sesudahnya22 migrasi tercatat, tidak ada yang pending,
constraint/trigger aktif, dan query readAccountSetup dengan role runtime berhasil.
Ini mengatasi query kolom yang sebelumnya gagal42703. Pemeriksaan tersebut tidak
memakai JWT akun mobile atau mengklaim hasil HTTP /me pengguna sudah200.
Detail, batas verifikasi dan langkah uji ulang ada di
[hasil perbaikan /me](backend-me-500-follow-up.md).

Sebelum mengaktifkan fitur baru, terapkan migrasi0021 sekali melalui tooling
migrasi admin yang sudah ada, lalu deploy source terbaru. Migrasi menambah kolom
dan fungsi/trigger kompatibilitas tanpa menghapus kolom lama atau akun. Role runtime
tetap bukan role migrasi; default table-level grants mencakup kolom baru. Jika
kebijakan DB membatasi EXECUTE fungsi secara khusus, pastikan runtime dapat
memanggil `musmove_valid_focus_areas(text[])` dan trigger kompatibilitasnya.
Cek capability secara operasional (bukan startup rutin mobile), lalu uji baca/write
dengan akun uji yang disetujui. Verifikasi runtime grants, error, retry dan respons
gabungan sebelum mengklaim fitur siap production. Jangan rollback ke source lama
tanpa meninjau batasan tampilan/penyimpanan multi-pilih pada klien lama.
Tidak perlu DDL/env baru untuk fitur workout atomik itu; jangan menjalankan migrasi
lama ulang. **Berbeda untuk multi-otot22 Oktober: migrasi0021 diperlukan.**

Untuk fitur gerakan baru manual (21 Oktober), deployment juga perlu memuat
capability `manualWorkoutAtomicExercises: true`. Source fitur ini belum merupakan
konfirmasi production: jangan aktifkan submit gerakan baru di mobile sampai
deploy target dan uji kontrak dengan akun uji yang disetujui telah dikonfirmasi.
Tes lokal mencakup sukses gabungan, gagal insert gerakan kedua/workout,
rollback row/event/receipt/sequence, retry dengan respons awal diabaikan,
payload berubah/key sama, mode, refs/ID duplikat/katalog/tombstone, lintas akun,
ukuran payload, snapshot immutable, runtime role, dan payload tanpa newExercises.

Mobile adalah project terpisah: belum diubah/dibuild di pekerjaan backend ini.
Transisi SQLite/outbox lama tetap membutuhkan rencana tersendiri; jangan
menghapus progres, data pending, atau hasil write yang belum diketahui.

## 10. Checklist frontend: seluruh fitur

- Auth tetap melalui proxy Next.js; jangan mengganti JWT dengan sessionToken
  pada API data, atau menganggap sesi tersimpan pasti masih valid.
- Startup satu /me; routing setup/skip berdasarkan boolean server, tanpa meta,
  bootstrap/pull rutin, draft wizard, flag skip atau default profil buatan.
- Editor memakai state yang sudah ada di memori; satu PATCH saat Simpan berubah,
  tanpa request per field dan tanpa GET otomatis setelah ACK.
- Target otot memakai focusAreas, full eksklusif, tanpa focus:null yang ikut
  terkirim pada request multi-pilih. Tampilkan unavailable/unscheduled, jangan
  mengklaim semua pilihan pasti masuk saran mingguan. Aktifkan setelah migrasi0021,
  deploy capability multiMuscleFocus dan verifikasi kontrak tujuan selesai.
- Program/exercise memakai CRUD langsung, weekday dan prescription sesuai
  kontrak; program + exercise baru dapat disimpan satu transaksi.
- Workout hanya satu submit setelah Selesai; tidak start/resume/per-set/abort
  write. Simpan isian sementara dan key hanya di memori, jangan buang hasil
  yang belum mendapat ACK hanya karena timeout.
- Catatan manual dengan gerakan baru: satu POST /workouts beserta newExercises,
  tanpa request pendaftaran terpisah. Gunakan item/exercises kanonis respons;
  payload lama tanpa gerakan baru tetap berjalan. Aktifkan setelah deployment
  fitur atomik ini dikonfirmasi, bukan hanya karena file dokumentasinya tersedia.
- Favorit memakai favoriteVersion, bukan version katalog, dan hanya mengubah
  tempat yang dipilih; jangan mengirim seluruh daftar.
- Draft tetap privat; publikasi/laporan eksplisit mengikuti kontrak sosial lama.
- Dashboard/jadwal/statistik dimuat saat halaman membutuhkan; jangan menarik
  seluruh histori pada startup untuk menghitung rekap.
- Penghapusan akun mengikuti status server dan masa tunggu 7 hari, bukan
  hanya menghapus sesi lokal atau menampilkan sukses hapus fisik saat 202.
- Uji ownership, versi stale, retry, null/omission, rollback, data lama dan
  pergantian akun; jangan silent overwrite atau memakai respons sesi lama.
- Jangan menghapus SQLite/outbox/data legacy otomatis. Cutover Flutter, build
  aplikasi dan deploy belum dilakukan oleh pekerjaan backend ini.
- Untuk handoff manusia cukup dokumen ini. Jika memakai generator client,
  sertakan pasangan openapi.yaml dan openapi-online.json yang sudah ditautkan.
