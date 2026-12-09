# Panduan Instalasi — Character Report Progress v2.3.1 (PRO)

Sekolah Insan Cendekia Madani. Backend berjalan di **Google Apps Script** (database Google Sheets, berkas di Google Drive). Frontend berjalan di **GitHub Pages**.

---

## 1. Yang baru di v2

| Bagian | Isi |
|---|---|
| Kecepatan | Cache berlapis, data hanya dikirim ulang bila berubah, server dipanaskan otomatis, notifikasi dikirim di belakang layar |
| Keamanan | Semua kunci dan token hanya di Script Properties; menu **Settings & Security** |
| Migrasi data | Menu **Data Migration** (Scan dulu, lalu Run Import, aman diulang) |
| WhatsApp & Email | Notifikasi otomatis (Fonnte + Gmail) dan blast per batch |
| CRM | Menu **CRM Contacts** untuk siswa, wali, staf, dan kontak lain |
| Aplikasi di HP | Tombol **Install App** (PWA), terbuka dari cache, pemberitahuan versi baru |

### Hasil ukur (data besar, di simulator)

Angka berikut diukur pada **simulator lokal**, bukan server Google. Di Google asli angkanya lebih besar; yang berguna adalah perbandingannya.

| Skenario | v1 | v2 |
|---|---|---|
| Login Wakasis sampai halaman tampil | 941 ms | 335 ms |
| Login wali kelas sampai halaman tampil | 555 ms | 203 ms |
| Ganti term | 913 ms | 410 ms |
| Buka ulang aplikasi (dari cache) | 505 ms | 131 ms |
| Segarkan saat data tidak berubah | 302–388 ms, 615 KB | 6–8 ms, 0 KB |
| Kerja server: muat data siswa (cache hangat) | ±210 ms | 5–9 ms |
| Kerja server: siswa menyimpan 1 checklist | 2× baca Sheets, ±254 ms | tanpa baca Sheets, ±2 ms |

Muat data pertama saat cache server dingin kurang lebih sama dengan v1. Karena itu ada pemanasan otomatis (bagian 10).

---

## 2. Pilih jalur pemasangan

| Kondisi Anda | Jalur |
|---|---|
| Belum pernah memasang aplikasi ini | **A. Pemasangan baru** |
| v1 sudah terpasang, ingin diperbarui (URL tetap) — **disarankan** | **B. Upgrade di tempat** |
| v1 sudah dipakai, tetapi v2 ingin dipasang terpisah sebagai proyek baru | **C. Proyek baru + import data** |

### Berkas yang Anda terima

| Berkas | Dipakai di |
|---|---|
| `Kode.gs`, `Auth.gs`, `Data.gs`, `Rahasia.gs`, `Layanan.gs`, `Rapor.gs`, `AI.gs`, `Cepat.gs`, `Notifikasi.gs`, `CRM.gs`, `Migrasi.gs`, `Setup.gs` (12 berkas) | Editor Apps Script |
| `appsscript.json` | Editor Apps Script (manifest) |
| `character-report-progress-v2.zip` | Frontend untuk GitHub |
| `PANDUAN-INSTALASI.md` | Panduan ini |

**Berkas `.gs` dan `appsscript.json` jangan diunggah ke GitHub.**

---

## A. Pemasangan baru

Gunakan akun Google yang akan menjadi **pemilik data sekolah**.

### A1. Buat proyek dan manifest
1. Buka https://script.google.com → **New project** → beri nama `CharacterReport API`.
2. **Project Settings** (roda gigi) → centang **Show "appsscript.json" manifest file in editor**.
3. Kembali ke **Editor**, buka `appsscript.json`, ganti seluruh isinya dengan isi berkas yang Anda terima, simpan.

### A2. Tambahkan 12 berkas kode
1. Ubah nama `Code.gs` menjadi `Kode`, ganti isinya dengan isi `Kode.gs`.
2. Untuk 11 berkas lain: **+** → **Script**, beri nama persis tanpa `.gs` (`Auth`, `Data`, `Rahasia`, `Layanan`, `Rapor`, `AI`, `Cepat`, `Notifikasi`, `CRM`, `Migrasi`, `Setup`), tempel isinya.
3. Tekan **Ctrl+S**.

### A3. (Opsional) Email admin
Bawaannya email Google yang menjalankan setup. Untuk email lain: **Project Settings → Script Properties → Add script property**: `ADMIN_EMAIL`.

### A4. Jalankan setup
1. Buka `Setup.gs` → pilih fungsi **setupAppEnvironment** → **Run**.
2. Beri izin: **Review permissions** → pilih akun → **Advanced** → **Go to CharacterReport API (unsafe)** → **Allow**. Peringatan ini muncul karena skrip buatan sendiri belum diverifikasi Google.
3. Buka **Execution log**. **Catat email dan password admin** (hanya ditampilkan sekali). Log juga memuat tautan spreadsheet, folder Drive, templat rapor, dan baris `Pemicu : tugasBerkala (tiap 1 menit) terpasang`.

Setup aman dijalankan ulang: rahasia, spreadsheet, dan data yang sudah ada tidak ditimpa.

### A5. (Opsional) Data contoh
Jalankan **isiDataContoh** untuk uji coba. Log menampilkan akun demo dan satu password bersama. Akun `...@example.com` tidak dikirimi email. **Sebelum dipakai sungguhan jalankan `hapusDataContoh`.**

### A6. Deploy
1. **Deploy → New deployment** → roda gigi → **Web app**.
2. **Execute as: Me**. **Who has access: Anyone**.
3. **Deploy**, salin **Web app URL** (berakhiran `/exec`).
4. Buka URL itu di jendela Incognito. Harus muncul JSON berisi `"message":"API siap."`

"Anyone" diperlukan agar GitHub Pages bisa memanggil API. Setiap permintaan selain login tetap wajib membawa token sesi, dan hak akses dicek di server.

### A7. Isi alamat backend
Ekstrak ZIP, buka `js/config.js` dengan Notepad, isi `GAS_URL`, simpan:

```js
window.APP_CONFIG = {
  GAS_URL: 'https://script.google.com/macros/s/XXXXXXXX/exec',
  APP_NAME: 'Character Report Progress',
  SCHOOL: 'Sekolah Insan Cendekia Madani'
};
```

`config.js` hanya boleh berisi URL ini. Jangan menaruh token atau password di sana.

### A8. Pasang di GitHub Pages
1. Sekali saja: pasang Git (https://git-scm.com/download/win), buat akun https://github.com, lalu di PowerShell:

```bash
git config --global user.name "Nama Anda"
git config --global user.email "email-akun-github@contoh.com"
```

2. Di GitHub: **+ → New repository** → nama `character-report-progress` → **Public** → **jangan** centang README, .gitignore, atau license → **Create repository**.
3. Buka folder hasil ekstrak (yang **langsung** berisi `index.html`), klik address bar File Explorer, ketik `powershell`, Enter. Periksa:

```bash
dir
```

Harus terlihat `index.html`, `sw.js`, folder `css`, `js`, `fonts`. **Jangan lanjut sebelum `index.html` terlihat.**

4. Jalankan satu per satu (ganti `USERNAME`):

```bash
git init
git add .
git commit -m "Upload pertama v2"
git branch -M main
git remote add origin https://github.com/USERNAME/character-report-progress.git
git push -u origin main
```

5. Bila diminta password, pakai **Personal Access Token**: https://github.com/settings/tokens → **Generate new token (classic)** → centang **repo** → salin → tempel sebagai password (layar tetap terlihat kosong, itu normal). Bila muncul jendela login GitHub, cukup login.
6. Di repository: **Settings → Pages** → Source **Deploy from a branch** → **main** dan **/ (root)** → **Save** → centang **Enforce HTTPS**.

Tunggu 1–2 menit. Alamat: `https://USERNAME.github.io/character-report-progress/`

Lanjutkan ke bagian **3. Pengaturan pertama**.

---

## B. Upgrade di tempat (v1 → v2)

Spreadsheet, folder Drive, URL `/exec`, dan password pengguna tetap. v2 hanya **menambah** sheet dan kolom.

> **Kerjakan di luar jam pemakaian, dan lakukan B3 lalu B4 tanpa jeda.** Setelah B3, versi lama yang masih aktif menolak password sampai B4 selesai.

### B1. Cadangkan
1. Buka spreadsheet database → **File → Make a copy**.
2. Salin isi 6 berkas `.gs` lama dan `appsscript.json` lama ke folder di komputer (atau simpan berkas v1 yang dulu Anda terima).

### B2. Ganti kode
Di proyek Apps Script **yang sama**:
1. Ganti seluruh isi `appsscript.json` (tampilkan lewat **Project Settings** bila tersembunyi).
2. Ganti isi 6 berkas lama: `Kode`, `Auth`, `Layanan`, `Rapor`, `AI`, `Setup`.
3. Tambah 6 berkas baru: `Data`, `Rahasia`, `Cepat`, `Notifikasi`, `CRM`, `Migrasi`.
4. **Ctrl+S**.

### B3. Jalankan setup
Pilih **setupAppEnvironment** → **Run** → setujui izin baru (kirim email, pemicu waktu, akses layanan luar). Log berakhir dengan `Setup versi 2.3.1 selesai`.

Setup memindahkan `SESSION_SECRET` lama menjadi `PASSWORD_PEPPER` (agar password lama tetap berlaku) dan membuat `SESSION_SECRET` baru.

### B4. Terbitkan versi baru
**Deploy → Manage deployments → ikon pensil → Version: New version → Deploy.** Jangan memakai *New deployment*, karena URL-nya akan berubah.

Semua pengguna perlu **login ulang satu kali**. Password tidak berubah.

### B5. Perbarui frontend
1. Ekstrak ZIP v2, salin **semua isinya** ke folder repository lama Anda, pilih **Replace**.
2. **Penting:** `js/config.js` ikut tertimpa dan kosong. Buka dan isi lagi `GAS_URL` dengan URL `/exec` yang sama.
3. Di folder repository:

```bash
git status
git add .
git commit -m "Upgrade ke v2"
git push
```

4. Tunggu 1–2 menit, buka aplikasi, tekan **Ctrl+Shift+R**. Di HP: tutup aplikasi lalu buka lagi, atau tekan **Reload** bila muncul pemberitahuan versi baru.

### B6. Periksa
- Login admin → menu **Settings & Security** → **Server version** `2.1.0`, **Background timer installed** terisi.
- Uji satu akun siswa: login dan isi satu checklist.

---

## C. Proyek baru + import data

App lama **hanya dibaca**, tidak diubah. Gunakan **akun Google yang sama** agar berkas Drive lama tetap bisa dibuka.

1. Kerjakan jalur **A** (proyek, spreadsheet, dan URL baru). Jangan jalankan `isiDataContoh`. Untuk frontend, pakai repository baru (mis. `character-report-v2`).
2. Agar password lama berlaku: buka proyek **lama** → **Project Settings → Script Properties** → salin nilai `PASSWORD_PEPPER` bila ada, jika tidak ada salin `SESSION_SECRET`. Di proyek **baru** tambahkan property `PASSWORD_PEPPER_LAMA` dengan nilai itu. Jangan kirim nilai ini lewat chat atau menaruhnya di spreadsheet.

### Import Data dari App Lama
3. Login admin di app baru → menu **Data Migration**.
4. Tempel tautan atau ID **spreadsheet lama**.
5. Pilih data. Bawaannya semua kecuali **Audit log**.
6. Biarkan **Overwrite rows that already exist here** mati.
7. Tekan **Scan (Dry Run)**. Belum ada yang ditulis. Baca tabel dan peringatannya.
8. Tekan **Run Import** (aktif setelah Scan dengan pilihan yang sama) → konfirmasi. Jangan tutup halaman.
9. Uji login satu akun lama tiap peran, dan cocokkan jumlah siswa serta satu rapor.

Aturan penggabungan saat Overwrite mati:
- Data yang belum ada akan ditambahkan.
- Data yang sudah ada hanya diisi pada kolom yang masih kosong, dan perubahan di app baru dipertahankan.
- Checklist aksi, pembukaan ulang hari, observasi, nilai manual, asesmen, rapor, dan tindak lanjut **diperbarui bila versi di app lama lebih baru**. Karena itu Scan bisa menampilkan angka *Will update*.
- Akun dengan email yang sudah ada di app baru (misalnya admin) tidak digandakan; datanya disambungkan ke akun tersebut, yang tetap memakai password app baru.

Yang tidak dipindahkan: sesi login, dan penghapusan baris yang terjadi di app lama.

### Cutover
1. Tepat sebelum pindah, minta pengguna berhenti memakai app lama.
2. Jalankan **Scan** lalu **Run Import** sekali lagi untuk mengambil data terbaru.
3. Bagikan alamat baru.
4. Arsipkan deployment lama (**Deploy → Manage deployments → Archive**) dan hapus pemicunya bila ada. Spreadsheet lama simpan sebagai arsip.

---

## 3. Pengaturan pertama (pemasangan baru)

1. Login dengan akun admin (**Super Admin**), ganti password. Super Admin dapat mengerjakan semua langkah di bawah sendiri, termasuk karakter **Spiritual**. Bila tugas dibagi, buat akun Wakasis dan Kepala Asrama.
2. **Users & Master Data**, berurutan:
   1. **School Unit**: nama sekolah, program, kop, kepala sekolah, kota, email bantuan.
   2. **Accounts**: Wakasis, Kepala Asrama, Kepala Sekolah, Wali Kelas, Pembina.
   3. **Classes**: kelas serta Homeroom I dan II.
   4. **Dormitories**: asrama dan pembinanya.
   5. **Import**: siswa dari Excel/CSV. Kolom: `nama, email, role, nis, gender, kelas, asrama, password, hp, nama_wali, hp_wali` (empat terakhir opsional).
3. Catat password sementara dan bagikan.
4. **Term Setup** (Wakasis): buat term, pilih karakter **Social**.
5. Login **Kepala Asrama** → **Term Setup**: pilih karakter **Spiritual**.
6. **Behaviors & Schedule**: Wakasis (Social) dan Kepala Asrama (Spiritual) mengisi jadwal serta 5 perilaku konkret tiap karakter. Minggu Action dimulai hari Senin. Siswa bisa mengisi hari yang sudah tiba, termasuk yang sudah lewat, sampai **1 bulan setelah tanggal selesai karakter** (sejak v2.3.1). Setelah itu hari yang kosong dihitung 0, kecuali guru memakai **Reopen day**. Term harus berstatus Active.
7. Wakasis mengaktifkan term di **Term Setup**.
8. **Materials** dan **Assessment Setup** (sejak v2.3): satu materi dan satu kuis pilihan ganda per karakter, **sama untuk semua siswa** dari kelas dan asrama mana pun.
   - **Wakasis** mengunggah materi, membuat kuis (boleh dengan AI), dan menerbitkannya untuk karakter **Social**.
   - **Kepala Asrama** melakukan hal yang sama untuk karakter **Spiritual**.
   - **Wali kelas dan pembina** hanya melihat Materials (tanpa tombol unggah) dan memantau siapa yang sudah membuka materi.
   - **Pembina asrama** mengisi **Paper Score** (nilai kertas 0–10) setelah mengoreksi kerja siswa di asramanya, untuk karakter Social maupun Spiritual. Nilai kertas menggantikan skor kuis bila diisi.
   - **Wali kelas** tidak punya menu Assessment Setup. Wali kelas tetap mengisi Observation dan Reflection untuk karakter Social.

**Alur rapor:** wali kelas/pembina membuat dan mengirim draf → Wakasis memverifikasi Social, Kepala Asrama memverifikasi Spiritual → Kepala Sekolah menyetujui atau mengembalikan → **Publish** → siswa melihat dan mengunduh.

**Mencetak:** tombol **Print** (A4, skala 100%) paling sama dengan contoh. PDF resmi memakai templat Google Docs dengan tata letak sedikit berbeda; templat boleh dirapikan asalkan penanda `{{...}}` tidak diubah.

---

### Peran Super Admin

Akun admin pertama berperan **Super Admin**: memegang hak Wakasis, Kepala Asrama, Kepala Sekolah, wali kelas, dan pembina untuk semua kelas dan asrama. Ia tidak bisa bertindak sebagai siswa. Hanya Super Admin yang dapat membuat, mengubah, atau me-reset akun Super Admin. Pada instalasi lama, `setupAppEnvironment` menaikkan akun admin pemilik satu kali (password tidak berubah). Cadangannya: fungsi `jadikanSuperAdmin` dengan Script Property `SUPERADMIN_EMAIL`.

---

## 4. Kunci dan rahasia

| Nama (Script Properties) | Cara mengisi |
|---|---|
| `SESSION_SECRET`, `PASSWORD_PEPPER` | Otomatis oleh setup. **Jangan hapus atau ubah `PASSWORD_PEPPER`**: semua password akan gagal. |
| `PASSWORD_PEPPER_LAMA` | Manual, hanya untuk jalur C |
| `GEMINI_API_KEY` | Menu **Settings & Security** (opsional) |
| `FONNTE_TOKEN` | Menu **Settings & Security** atau **WhatsApp & Email → Configuration** |
| `GEMINI_MODEL`, `ADMIN_EMAIL` | Manual, opsional |

- Token yang sudah disimpan hanya tampil tersamar. Kolom kosong = tidak berubah; hapus lewat tombol **Remove**.
- API key Gemini dibuat di https://aistudio.google.com/apikey. Tanpa key, soal dan komentar rapor tetap bisa dibuat manual / dari bank kalimat. Nama dan NIS siswa tidak dikirim ke AI.
- Sheet `AppConfig` hanya cerminan ID (baca saja).
- Siapa pun yang punya akses **edit** ke proyek Apps Script bisa melihat Script Properties. Batasi editor.
- Mengeluarkan semua pengguna: jalankan `rotasiSecretSesi` (password tetap).
- **Preview material files through Drive links** (Settings & Security): mati = berkas privat; hidup = pratinjau lebih cepat, tetapi siapa pun yang punya tautan bisa melihat. Berlaku untuk unggahan berikutnya.

---

## 5. WhatsApp (Fonnte) dan Email

Notifikasi **mati secara bawaan**.

### Menyiapkan WhatsApp
1. Daftar di https://fonnte.com, tambahkan **Device**, pindai QR dengan WhatsApp nomor sekolah (gunakan nomor khusus, bukan nomor pribadi).
2. Salin **token device**.
3. App → **WhatsApp & Email → Configuration** (Wakasis): tempel token → **Save Token** → **Check Device** (status harus `connect`).
4. **Test WhatsApp** ke nomor Anda sendiri.
5. Tekan **Use this site's address** agar tautan `{link}` benar.
6. Nyalakan **Send WhatsApp notifications** dan/atau **Send email notifications**, pilih kejadian, tekan **Save Configuration**.
7. Isi nomor HP: staf dan siswa di **Users & Master Data → Accounts** (atau kolom `hp` saat import), wali di data siswa (`nama_wali`, `hp_wali`). Format `081234567890`.

### Kejadian bawaan

| Kejadian | WhatsApp | Email |
|---|---|---|
| Akun dibuat, reset password | ✔ | ✔ |
| Term diaktifkan | – | ✔ |
| Materi baru | – | – |
| Asesmen terbit, pengingat guru, hari Action dibuka kembali | ✔ | – |
| Rapor diajukan, rapor siap disetujui | – | ✔ |
| Rapor dikembalikan, rapor terbit (siswa) | ✔ | ✔ |
| Rapor terbit (wali) | ✔ | – |

Kalimat tiap pesan bisa diubah (**Wording**). Pesan tidak pernah memuat password; password sementara dibagikan sekolah secara terpisah.

### Blast WhatsApp
Tab **Blast WhatsApp** (Wakasis dan Kepala Asrama): tulis pesan (variabel `{nama}` `{info}` `{institusi}` `{link}`), pilih penerima dari CRM atau ketik `nomor|nama`, pilih batch 10/20/50 dan jeda (`5` atau `3-8` detik), **Create Blast**. Batch pertama langsung diproses, sisanya dikirim di belakang oleh pemicu (±1 batch per menit) atau lewat **Send Next Batch**. **Stop** membatalkan yang belum terkirim. Maksimal 5.000 penerima per blast.

Tab **Queue & History** menampilkan antrean dan kuota email. Status *terkirim* berarti diterima Fonnte, belum tentu sampai ke penerima.

### Agar nomor tidak diblokir
- Kirim hanya kepada orang yang mengenal sekolah dan setuju dihubungi.
- Pakai jeda acak (mis. `5-10`) dan batch kecil, terutama untuk nomor baru.
- Variasikan isi dan sebut `{nama}`.
- Hormati permintaan berhenti: tandai **Opt Out** di CRM (otomatis dikeluarkan dari blast).
- Jangan kirim ratusan pesan sekaligus pada hari pertama.

Risiko pemblokiran tetap ada karena Fonnte bukan layanan resmi WhatsApp Business API.

### Email
Dikirim dari akun Google pemilik skrip. Kuota Google saat panduan ditulis: **100 penerima/hari** (gmail.com), **1.500/hari** (Workspace).

Balasan WhatsApp yang masuk (webhook Fonnte) belum dibuat; bisa ditambahkan bila diperlukan.

---

## 6. CRM Contacts

Untuk Wakasis, Kepala Asrama, dan Kepala Sekolah (baca saja).

- Kontak siswa, wali, dan staf disusun otomatis dari data akun (sinkron berkala, atau **Sync Now**). Nama, email, dan nomor mereka diubah di **Users & Master Data**.
- **Add Contact** / **Import** (CSV, unduh templatnya, maks. 2.000 baris) untuk kontak lain.
- Tag, catatan, dan riwayat tersimpan per kontak.
- **Check WhatsApp** menandai nomor yang terdaftar (tergantung paket Fonnte).
- **Duplicates** menggabungkan nomor ganda, **Export** mengunduh Excel.

---

## 7. Pasang aplikasi di HP

- **Android (Chrome):** buka alamat aplikasi → tombol **Install App** (ikon HP di bagian atas, di menu, atau di **Profile**) → **Install**. Bila tombol tidak ada: menu ⋮ → **Install app / Add to Home screen**.
- **iPhone/iPad:** buka di **Safari** → **Share** → **Add to Home Screen** → **Add**.
- **Laptop (Chrome/Edge):** tombol yang sama, atau ikon pasang di address bar.

Aplikasi terpasang tetap bisa dibuka tanpa internet dengan data terakhir. Isian yang dibuat saat offline dikirim ketika tersambung lagi. Login, unggah berkas, PDF, dan AI tetap butuh internet. Tombol tidak tampil bila aplikasi sudah terpasang.

---

## 8. Pembaruan berikutnya

**Backend:** tempel kode → simpan → jalankan `setupAppEnvironment` bila rilis menambah sheet, kolom, atau izin → **Deploy → Manage deployments → pensil → New version → Deploy**.

**Frontend:** setelah mengubah berkas, naikkan **tiga** penanda versi bersamaan:
1. `const VERSION = 'crp-v4'` di `sw.js` → mis. `crp-v6`
2. `const V = '?v=2.2'` di `sw.js` → `?v=2.3.1`
3. semua `?v=2.2` di `index.html` → `?v=2.3.1`

Lalu:

```bash
git add .
git commit -m "Pembaruan"
git push
```

### Kompatibilitas (diuji di simulator)

| Frontend | Backend | Hasil |
|---|---|---|
| v2 | v2 | Lengkap |
| v2 | v1 | Fitur lama jalan; menu baru memberi tahu bahwa backend masih lama |
| v1 | v2 | Fitur lama jalan; menu baru belum ada |

---

## 9. Perawatan (jalankan dari editor Apps Script)

| Fungsi | Kegunaan |
|---|---|
| `jadikanSuperAdmin` | Menaikkan satu akun staf menjadi Super Admin (`SUPERADMIN_EMAIL` atau email pemilik) |
| `resetPasswordAdmin` | Lupa password admin; password baru ada di log |
| `segarkanCache` | Setelah mengubah data langsung di Spreadsheet |
| `cekPerforma` | Melihat cache hangat/dingin, antrean, pemicu |
| `matikanKeepWarm` / `nyalakanKeepWarm` | Mengatur pemanasan otomatis |
| `prosesAntrianNotif` | Memproses antrean pesan sekarang |
| `rotasiSecretSesi` | Mengakhiri semua sesi login |
| `buatTemplatRapor` | Membuat ulang templat rapor |
| `hapusDataContoh` | Menghapus data demo |

Mengedit Spreadsheet secara langsung: perubahan bisa tertahan cache hingga 6 jam. Wakasis cukup menekan tombol **Refresh data** di aplikasi, atau jalankan `segarkanCache`.

---

## 10. Tentang kecepatan dan kuota

- Pindah menu tidak memanggil server; data tampil dari perangkat lalu disegarkan di belakang.
- Isian langsung tampil di layar, lalu disinkronkan.
- Pemanasan: saat aplikasi dibuka, saat data diperbarui, dan oleh pemicu (sekitar tiap 5 menit). Ini menjaga **cache** tetap siap, tetapi tidak menjamin mesin Google selalu bebas *cold start*.
- Tetap menunggu Google beberapa detik: login pertama di perangkat baru, unggah/buka berkas, PDF resmi, dan AI.

**Kuota pemicu:** total waktu jalan pemicu dibatasi **90 menit/hari** (gmail.com) atau **6 jam/hari** (Workspace). Pemakaian `tugasBerkala` belum diukur di Google asli. Pada minggu pertama, buka menu **Executions**, lihat lama tiap run (kalikan ±1.440 run per hari). Bila mendekati batas, jalankan `matikanKeepWarm`. Bila masih tinggi dan Anda tidak memakai blast atau notifikasi otomatis, hapus pemicu `tugasBerkala` di menu **Triggers** (antrean pesan tidak lagi diproses di belakang secara terjadwal). Menjalankan `setupAppEnvironment` memasangnya kembali.

---

## 11. Kembali ke v1 (rollback jalur B)

1. Di **Script Properties**: ubah nilai `SESSION_SECRET` menjadi **sama dengan nilai `PASSWORD_PEPPER`**. Tanpa ini password ditolak.
2. Hapus pemicu `tugasBerkala` (menu **Triggers**).
3. Hapus 6 berkas baru (`Data`, `Rahasia`, `Cepat`, `Notifikasi`, `CRM`, `Migrasi`), lalu tempel kembali 6 berkas dan `appsscript.json` v1.
4. **Deploy → Manage deployments → pensil → New version → Deploy.**
5. Frontend: di folder repository jalankan `git revert HEAD --no-edit` lalu `git push` (bila upgrade dibuat dalam satu commit).

Login dengan password lama sesudah rollback sudah diuji di simulator. Sheet dan kolom tambahan v2 tertinggal; v1 tidak mengelolanya, sehingga bila baris akun/siswa dihapus di v1, nomor HP dan data wali bisa bergeser dari barisnya. Periksa data itu bila kelak naik lagi ke v2, lalu jalankan `rotasiSecretSesi`. Simpan cadangan dari langkah B1.

Rollback jalur C: cukup kembali memakai app lama (tidak pernah diubah). Data yang dibuat di app baru tidak ikut kembali.

---

## 12. Pemecahan masalah

| Gejala | Penyebab dan solusi |
|---|---|
| Situs 404 | `git init` di folder yang salah atau Pages belum aktif. `index.html` harus di halaman utama repository. |
| Tampilan polos | Folder `css`/`js` tidak terunggah. Unggah lewat terminal. |
| Aplikasi menyatakan backend belum diatur | `GAS_URL` kosong (sering setelah menimpa berkas saat upgrade). Isi, push. |
| "The backend is still the old version" | Backend belum diganti atau belum **New version**. |
| Tidak bisa terhubung | Buka `/exec` di Incognito: harus JSON tanpa login. Atur **Who has access: Anyone**. |
| Pilihan Anyone tidak ada | Minta admin Google Workspace mengizinkan, atau pakai akun lain. |
| Semua password ditolak saat upgrade | B3 sudah jalan tetapi B4 belum. Terbitkan **New version**, tunggu 10 menit bila akun terkunci. |
| Akun hasil import tidak bisa login | `PASSWORD_PEPPER_LAMA` belum diisi atau salah. Perbaiki, atau reset password. |
| WhatsApp tidak terkirim | Cek: saklar menyala, kejadian dicentang, nomor terisi, **Check Device** = connect, kuota Fonnte, pemicu terpasang. Lihat alasan di **Queue & History**. |
| Email tidak terkirim | Saklar email, kuota harian, atau alamat contoh `@example.com`. |
| Cek nomor WhatsApp gagal | Paket Fonnte tidak mendukung. Blast tetap bisa tanpa pengecekan. |
| Run Import tidak aktif | Tekan **Scan** dulu; mengubah pilihan mengharuskan Scan ulang. |
| Import tidak memberi jawaban | Mungkin masih berjalan atau melewati batas 6 menit. Tunggu, Scan lagi, lalu impor per kelompok data (induk dulu: akun, kelas, siswa, term). |
| Masih tampil versi lama | Naikkan penanda versi (bagian 8), push, Ctrl+Shift+R. |
| "Too many attempts" | 5 kali salah password. Tunggu 10 menit. |
| "The report template is missing" | Jalankan `buatTemplatRapor`. |

---

## 13. Batasan yang perlu diketahui

- Seluruh pengujian dilakukan dengan **simulator Google Apps Script dan Fonnte tiruan** serta browser otomatis. Belum diuji pada akun Google, WhatsApp, atau HP asli. Lakukan uji coba kecil sebelum diumumkan.
- Kecepatan nyata bergantung pada server Google dan jaringan.
- Satu eksekusi Apps Script maksimal 6 menit; data sangat besar perlu diimpor bertahap.
- Pesan terjadwal dikirim bertahap per menit, bukan seketika.
