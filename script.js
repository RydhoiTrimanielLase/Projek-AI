// ======================================================================
// [CHAIN OF THOUGHT: TAHAP 1 - PEMETAAN ELEMEN UI]
// Langkah pertama seorang Frontend Engineer adalah menangkap semua elemen HTML
// yang akan diajak berinteraksi. Kita simpan mereka dalam variabel konstan.
// ======================================================================
const uploadWrapper = document.getElementById('upload-wrapper');
const previewWrapper = document.getElementById('preview-wrapper');
const resultWrapper = document.getElementById('result-wrapper');

const uploadBtn = document.getElementById('upload-btn');
const imageInput = document.getElementById('image-upload');
const resetBtn = document.getElementById('reset-btn');

const imagePreview = document.getElementById('image-preview');
const aiLabel = document.getElementById('ai-label');
const aiConfidence = document.getElementById('ai-confidence');
const confidenceBarFill = document.getElementById('confidence-bar-fill');

// ======================================================================
// [CHAIN OF THOUGHT: TAHAP 2 - PERSIAPAN MODEL AI]
// Model kita berada di folder lokal. Kita butuh URL relatif menuju folder tersebut.
// Variabel 'model' dan 'maxPredictions' disiapkan dalam lingkup global agar
// bisa diakses oleh fungsi prediksi nantinya.
// ======================================================================
const URL = "./model/";
let model, maxPredictions;

// Fungsi asinkron (async) digunakan karena mengunduh dan membaca model 
// dari folder membutuhkan waktu (tidak instan). Kita tidak ingin UI "membeku".
async function initModel() {
    try {
        const modelURL = URL + "model.json";
        const metadataURL = URL + "metadata.json";

        // tmImage adalah objek dari library Teachable Machine yang kita load via CDN di HTML.
        // Fungsi load() mengambil topologi jaringan (model.json) dan bobotnya.
        model = await tmImage.load(modelURL, metadataURL);
        
        // Kita hitung ada berapa kelas penyakit yang ada di dalam model ini.
        maxPredictions = model.getTotalClasses();
        console.log("Sistem AI siap digunakan!");
    } catch (error) {
        console.error("Gagal memuat model. Pastikan Anda menjalankan proyek ini menggunakan VS Code Live Server.", error);
    }
}

// Panggil fungsi inisialisasi segera setelah file JS dimuat.
initModel();

// ======================================================================
// [CHAIN OF THOUGHT: TAHAP 3 - LOGIKA INTERAKSI PENGGUNA (UX)]
// Pengguna tidak suka melihat input file bawaan browser yang jelek.
// Oleh karena itu, saat tombol cantik kita diklik, kita meneruskan klik
// tersebut ke input file yang disembunyikan (hidden).
// ======================================================================
uploadBtn.addEventListener('click', () => {
    imageInput.click();
});

// Logika untuk tombol "Ganti Foto". Mengembalikan UI ke wujud semula.
resetBtn.addEventListener('click', () => {
    // 1. Kosongkan input file
    imageInput.value = '';
    // 2. Sembunyikan area pratinjau & hasil
    previewWrapper.classList.add('hidden');
    resultWrapper.classList.add('hidden');
    // 3. Tampilkan kembali area unggah
    uploadWrapper.classList.remove('hidden');
});

// ======================================================================
// [CHAIN OF THOUGHT: TAHAP 4 - PROSES PEMBACAAN GAMBAR]
// Saat pengguna memilih foto, event 'change' akan terpicu.
// Komputer hanya memahami gambar sebagai data biner. Kita harus mengubahnya
// menjadi bentuk yang bisa ditampilkan di layar (Data URL) menggunakan FileReader.
// ======================================================================
imageInput.addEventListener('change', function(event) {
    // Jika pengguna memilih file...
    if (event.target.files && event.target.files[0]) {
        const file = event.target.files[0];
        
        // Instansiasi objek FileReader
        const reader = new FileReader();
        
        // Definisikan apa yang terjadi ketika file selesai dibaca
        reader.onload = function(e) {
            // e.target.result berisi string base64 dari gambar. Kita masukkan ke src tag <img>
            imagePreview.src = e.target.result;
            
            // Ubah tampilan UI: Sembunyikan form unggah, tampilkan gambar & blok hasil
            uploadWrapper.classList.add('hidden');
            previewWrapper.classList.remove('hidden');
            resultWrapper.classList.remove('hidden');
            
            // Atur status "loading" secara visual
            aiLabel.innerText = "Menganalisis matriks piksel...";
            aiConfidence.innerText = "...";
            confidenceBarFill.style.width = "0%";

            // [PENTING] Kita berikan sedikit jeda (100 milidetik) agar browser
            // sempat merender (menampilkan) gambar di layar sebelum CPU/GPU
            // dibajak oleh proses kalkulasi AI yang berat.
            setTimeout(() => {
                analyzeImage();
            }, 100);
        }
        
        // Mulai proses pembacaan file
        reader.readAsDataURL(file);
    }
});

// ======================================================================
// [CHAIN OF THOUGHT: TAHAP 5 - KEKUATAN INFERENSI (CORE AI)]
// Di sinilah keajaiban terjadi. Model akan melihat piksel gambar di layar
// dan membandingkannya dengan pola yang sudah ia pelajari.
// ======================================================================
async function analyzeImage() {
    // Pencegahan error: Jika pengguna mengunggah foto sebelum model selesai diunduh
    if (!model) {
        aiLabel.innerText = "Model sedang dimuat, coba lagi sebentar...";
        return;
    }

    try {
        // model.predict() adalah fungsi bawaan TF.js/Teachable Machine.
        // Ia menerima elemen HTML (imagePreview) langsung sebagai input.
        const predictions = await model.predict(imagePreview);
        
        // Output dari predictions adalah array berisi semua kelas beserta probabilitasnya.
        // Contoh: [{className: "Bercak Daun", probability: 0.85}, {className: "Sehat", probability: 0.15}]
        
        // Kita ingin hasil dengan probabilitas tertinggi berada di posisi pertama (index 0).
        // Maka kita urutkan array tersebut secara menurun (descending).
        predictions.sort((a, b) => parseFloat(b.probability) - parseFloat(a.probability));

        // Ambil hasil pemenang (urutan pertama)
        const topResult = predictions[0];
        
        // Ubah nilai probabilitas (0.0 - 1.0) menjadi persentase (0% - 100%)
        const percentage = (topResult.probability * 100).toFixed(2);

        // ======================================================================
        // [CHAIN OF THOUGHT: TAHAP 6 - PEMBARUAN ANTARMUKA PENGGUNA]
        // Kembalikan hasil perhitungan matematika ke dalam layar agar bisa dibaca manusia.
        // ======================================================================
        aiLabel.innerText = topResult.className;
        aiConfidence.innerText = percentage + "%";
        
        // Animasikan progress bar sesuai persentase keyakinan model
        confidenceBarFill.style.width = percentage + "%";

    } catch (error) {
        console.error("Terjadi kesalahan saat menganalisis gambar:", error);
        aiLabel.innerText = "Gagal menganalisis gambar.";
    }
}