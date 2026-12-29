import type { customCardsPasteEn } from "@/i18n/customCardsPaste.en";

export const customCardsPasteId: Record<keyof typeof customCardsPasteEn, string> = {
  "cardLab.pasteCards.title": "Tempel kartu",
  "cardLab.pasteCards.label": "Teks kartu Anda",
  "cardLab.pasteCards.hint":
    "Tempel kartu-kartu Anda secara berurutan. Setiap kartu dimulai dengan baris berisi biaya dan warna, atau hanya warna untuk Digi-Egg.",
  "cardLab.pasteCards.tooLong": "Teks ini terlalu panjang. Tempel lebih sedikit kartu sekaligus.",
  "cardLab.pasteCards.read": "Kartu terbaca: {count}",
  "cardLab.pasteCards.count": "Kartu yang akan ditambahkan: {count}. Tempat kosong di set ini: {free}.",
  "cardLab.pasteCards.unread": "Baris yang tidak dibaca Aegis: {count}",
  "cardLab.pasteCards.unplaced": "Baris yang tidak ditempatkan Aegis: {count}",
  "cardLab.pasteCards.problems": "Kartu bermasalah: {count}",
  "cardLab.pasteCards.missing": "Aegis tidak dapat menambahkan kartu ini. Belum ada atau tidak diizinkan: {fields}",
  "cardLab.pasteCards.manualNote":
    "Kartu dengan teks efek dimulai sebagai Manual. Agar Aegis menjalankan efeknya, buka kartu lalu masuk ke langkah Efek.",
  "cardLab.pasteCards.imageNote":
    "Setelah Anda menambahkan kartu, Aegis akan membuat gambarnya. Biarkan halaman ini terbuka sampai semuanya siap.",
  "cardLab.pasteCards.tooMany":
    "Set ini tidak memiliki cukup ruang untuk semua kartu ini. Kartu yang perlu dilewati: {count}.",
  "cardLab.pasteCards.noRoom": "Aegis tidak menambahkan kartu apa pun. Tempat kosong di set ini: {count}.",
  "cardLab.pasteCards.refused":
    "Aegis tidak menambahkan kartu apa pun. “{name}” memiliki teks atau nilai yang tidak diizinkan. Ubah kartu ini atau lewati.",
  "cardLab.pasteCards.add": "Tambah kartu",
  "cardLab.pasteCards.adding": "Menambahkan kartu…",
  "cardLab.pasteCards.added": "Kartu ditambahkan: {count}",
  "cardLab.cardImages.title": "Buat gambar kartu",
  "cardLab.cardImages.running":
    "Aegis sedang menggambar setiap kartu dan menyimpan gambarnya. Biarkan halaman ini terbuka.",
  "cardLab.cardImages.progress": "{done} dari {total}",
  "cardLab.cardImages.busy": "Server sedang sibuk. Aegis menunggu beberapa detik lalu mencoba lagi.",
  "cardLab.cardImages.leftCount": "Kartu tanpa gambar: {count}",
  "cardLab.cardImages.stopped":
    "Aegis berhenti karena {failed} kartu berturut-turut gagal. Kartu yang belum dicoba: {count}.",
  "cardLab.cardImages.left":
    "Kartu Anda sudah disimpan. Anda belum dapat menerbitkan atau menguji set ini sampai setiap kartu memiliki gambar. Untuk menyelesaikannya nanti, pilih “Buat gambar kartu” di atas daftar kartu.",
  "cardLab.cardImages.continue": "Lanjutkan",
  "cardLab.cardImages.stop": "Berhenti dan tutup",
  "cardLab.cardImages.done": "Gambar kartu dibuat: {count}",
};
