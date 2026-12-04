# Deploy workbook inventori WARES via Apps Script

Dashboard, Detail SKU, Proyeksi Stok, Jadwal PM, Rencana Pesanan, dan Biaya membaca hasil model workbook. Tab, header, dan rumus sumber tetap digunakan. Konfigurasi `INVENTORY_SOURCE=fixture` menampilkan snapshot lokal.

## Workbook inventori terpisah

1. Buka workbook inventori dan pilih **Extensions → Apps Script**. Salin `google-apps-script/Code.gs` dan manifest `google-apps-script/appsscript.json` dari commit yang akan dipakai oleh WARES.
2. Di **Project Settings → Script Properties**, isi `WARES_INVENTORY_ONLY=1`, `WARES_INVENTORY_SPREADSHEET_ID` dengan ID workbook di antara `/d/` dan `/edit` pada URL Google Sheets, serta `WARES_API_SECRET` dengan secret acak minimal 32 karakter. Endpoint membuka workbook berdasarkan ID dan mode ini hanya menerima action `health` dan `inv.*`.
3. Deploy sebagai **Web app** dan jalankan sebagai pemilik workbook. Endpoint harus dapat diakses oleh server WARES sesuai kebijakan Workspace dan menggunakan secret pada body POST. Jika script sudah punya deployment, terbitkan versi baru melalui **Deploy → Manage deployments**.
4. Atur environment pada deployment pengujian WARES. Masukkan URL Web App yang berakhir dengan `/exec` dan secret yang sama.

   ```dotenv
   INVENTORY_SOURCE=sheets
   INVENTORY_SHEETS_API_URL=
   INVENTORY_SHEETS_API_SECRET=
   ```

5. Panggil `health` dengan POST ber-secret dan periksa `spreadsheetId` serta `inventoryOnly: true`. Verifikasi action di tabel berikut dan bandingkan hasilnya dengan workbook. Buka enam halaman inventori dan periksa badge **Google Sheets** sebelum mengaktifkan konfigurasi di produksi.

Untuk workbook gabungan, isi `WARES_OPERATIONAL_SPREADSHEET_ID` dengan ID workbook gabungan dan biarkan `WARES_INVENTORY_ONLY` serta kedua variabel `INVENTORY_SHEETS_API_*` kosong. Bila `WARES_INVENTORY_SPREADSHEET_ID` kosong, pembacaan inventori memakai ID operasional tersebut. Dengan `INVENTORY_SOURCE=sheets`, inventori menggunakan `GOOGLE_SHEETS_API_URL` dan `GOOGLE_SHEETS_API_SECRET` yang sama dengan adapter operasional. Periksa hasil `health` untuk memastikan tab Master Data, jurnal masuk/keluar, dan templat laporan siap sebelum mengalihkan sumber operasional.

Halaman inventori yang sedang terlihat membaca ulang secara berkala saat memakai sumber Sheets.

## Kontrak action

| Action | Tab sumber |
|---|---|
| `inv.dashboard` | `DASHBOARD` |
| `inv.dashboard-analysis` | `ECONOMIC` dan `COMPARISON` (opsional) |
| `inv.dashboard-charts` | 26 tab workbook `final`, termasuk tab tersembunyi |
| `inv.rmhasil` | `RM_HASIL` |
| `inv.demand` | `DATA_DEMAND (RM)` |
| `inv.proyeksi` | `OP_STOK` |
| `inv.pola` | `DATA_SKU TERPAKAI` |
| `inv.oporder` | `OP_ORDER` |
| `inv.oprencana` | `OP_RENCANA` |
| `inv.pm` | `PM_OVERHAUL` atau `OP_PM` |

Jika workbook memakai `OP_PM`, halaman Jadwal PM menampilkan kebutuhan sparepart untuk setiap interval review aktif. Susunan `PM_OVERHAUL` tetap menyediakan kalender dan rincian overhaul.

Dashboard menampilkan analisis `ECONOMIC` dan `COMPARISON` kepada peran yang memiliki akses Biaya & Evaluasi. Tabel memakai tampilan angka dari workbook, termasuk rupiah, persentase, dan tanggal.

Grafik Dashboard memakai rentang sesuai tata letak workbook `final`. Warehouse dan Admin melihat 26 tab, sedangkan Maintenance melihat grafik yang sesuai aksesnya. Tab transaksi kosong tampil tanpa angka. Verifikasi jumlah grafik dan 99 SKU setelah mengganti versi deployment Apps Script.

## Kontrak header (jangan diubah tulisannya)

- **DASHBOARD** — tabel SKU: `No.`, `Mesin`, `Sparepart`, `ECR`, `Satuan`,
  `Lead time L (hari)`, `Kebutuhan PM jendela L+R`, `Kuantil RM jendela L+R`,
  `Target S`, `Stok fisik`, `Pesanan dalam perjalanan`, `Posisi persediaan`,
  `Kebutuhan selama L (PM + RM)`, `Status`, `Jumlah pesan (unit)`, `Perkiraan tiba`,
  `Tindak lanjut`. Ringkasan: baris ber-header `Total SKU`/`Kritis`/`Pesan sekarang`/
  `Cukup`/`% Cukup`/`Nilai pesanan (Rp)` (nilai di baris bawahnya). Panel kiri:
  label `Tanggal acuan (review)`, `Periode review R (hari)`, `Service level`.
  Per-mesin: baris ber-header `Mesin`/`Kritis`/`Pesan sekarang`/`Cukup`/`Total`,
  berakhir pada baris `TOTAL`.
- **RM_HASIL** — header di baris 1: `No`, `Kategori`, `Kriteria`, `Nama Barang`,
  `Lead Time (hari)`, `Service Level`, `Total Keluar (35 mgg)`, `Rata-rata / minggu`,
  `Std Dev / minggu`, `Demand selama LT (mu)`, `Std Dev selama LT (sigma)`, `z`,
  `STOK HOLD (ROP) REKOMENDASI`, `SAFETY STOCK (SS) REKOMENDASI`, `Dasar`.
- **DATA_DEMAND (RM)** — baris ber-sel memuat `KEY`; kolom minggu = angka 1..N di kanannya.
- **OP_STOK** — baris `Tanggal review`, `Nilai stok positif (Rp)`,
  `Jumlah SKU kekurangan`; blok per-SKU ber-header `No`/`Bagian`/`Nama sparepart`
  dengan tanggal review di kolom-kolom berikutnya. (Horizon dibatasi 53 review pertama.)
- **DATA_SKU TERPAKAI** — header baris 1: `NAMA BARANG`, `BAGIAN`, `TYPE BARANG`,
  `ADI`, `CV^2`, `Pola Demand`.

> Perubahan tulisan header akan membuat parser gagal menemukan kolom. Regresi dijaga
> oleh `src/lib/inventory/apps-script-inv.test.ts` (menjalankan `Code.gs` di `node:vm`).
