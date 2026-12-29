import type { customCardsPasteEn } from "@/i18n/customCardsPaste.en";

export const customCardsPasteId: Record<keyof typeof customCardsPasteEn, string> = {
  "cardLab.pasteCards.title": "Tempel kartu",
  "cardLab.pasteCards.label": "Teks kartu Anda",
  "cardLab.pasteCards.hint":
    "Tempel kartu satu per satu secara berurutan. Setiap kartu dimulai dengan baris berisi biaya dan warna, atau hanya warna untuk Digi-Egg.",
  "cardLab.pasteCards.tooLong": "Teks ini terlalu panjang. Tempel lebih sedikit kartu sekaligus.",
  "cardLab.pasteCards.read": "Kartu terbaca: {count}",
  "cardLab.pasteCards.count": "Kartu yang akan ditambahkan: {count}. Tempat kosong di set ini: {free}.",
  "cardLab.pasteCards.unread": "Baris di luar kartu: {count}",
  "cardLab.pasteCards.unplaced": "Baris yang tidak ditempatkan: {count}",
  "cardLab.pasteCards.missing": "Aegis tidak dapat menambahkan kartu ini. Belum ada: {fields}",
  "cardLab.pasteCards.manualNote":
    "Kartu dengan teks efek dimulai sebagai Manual. Agar Aegis menjalankan efeknya, buka kartu lalu masuk ke langkah Efek.",
  "cardLab.pasteCards.imageNote":
    "Aegis membuat gambar kartu setelah menambahkan kartu. Biarkan halaman ini terbuka sampai semuanya siap.",
  "cardLab.pasteCards.tooMany":
    "Set ini tidak punya tempat untuk semua kartu ini. Kartu yang harus dikeluarkan: {count}.",
  "cardLab.pasteCards.noRoom": "Tidak ada kartu yang ditambahkan. Tempat kosong di set ini: {count}.",
  "cardLab.pasteCards.refused":
    "Tidak ada kartu yang ditambahkan. “{name}” memiliki teks atau nilai yang tidak diizinkan. Ubah kartu itu atau keluarkan.",
  "cardLab.pasteCards.add": "Tambah kartu",
  "cardLab.pasteCards.added": "Kartu ditambahkan: {count}",
  "cardLab.cardImages.title": "Buat gambar kartu",
  "cardLab.cardImages.running": "Aegis menggambar setiap kartu dan menyimpan gambarnya. Biarkan halaman ini terbuka.",
  "cardLab.cardImages.progress": "{done} dari {total}",
  "cardLab.cardImages.left":
    "Kartu tanpa gambar: {count}. Kartu ini sudah disimpan. Anda belum dapat menerbitkan atau menguji set sampai setiap kartu memiliki gambar. Untuk membuat gambar nanti, pilih “Buat gambar kartu” di atas daftar kartu.",
  "cardLab.cardImages.continue": "Lanjutkan",
  "cardLab.cardImages.stop": "Berhenti dan tutup",
  "cardLab.cardImages.done": "Gambar kartu dibuat: {count}",
};
