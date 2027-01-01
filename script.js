const supabaseClient = supabase.createClient(
  "https://jobkxneryyitoilvkuud.supabase.co",
  "sb_publishable_vIvc9ZbqgeaSnHYBVkBVpA_qAmcCK3R"
);

// PIN Admin (bebas ganti sesukamu)
const PIN_ADMIN = "123456";

// URL dasar bucket Foto-Pengurus di Supabase Storage
const BASE_FOTO_URL = "https://jobkxneryyitoilvkuud.supabase.co/storage/v1/object/public/Foto-Pengurus/";

function getFotoUrl(p) {
  if (!p || !p.foto) return "";
  return `${BASE_FOTO_URL}${p.foto}`;
}

const menuUtama = document.getElementById("menuUtama");
const pengurusBtn = document.getElementById("pengurusBtn");
const scanBtn = document.getElementById("scanBtn");
const izinBtn = document.getElementById("izinBtn");
const adminBtn = document.getElementById("adminBtn");

const daftarPengurus = document.getElementById("daftarPengurus");
const scanContainer = document.getElementById("scanContainer");
const izinContainer = document.getElementById("izinContainer");
const adminContainer = document.getElementById("adminContainer");

let html5QrCode = null;
let sedangProsesScan = false;

// ==========================================
// 1. MENU DATA PENGURUS
// ==========================================
pengurusBtn.addEventListener("click", async () => {
  sembunyikanSemua();
  daftarPengurus.style.display = "flex";
  daftarPengurus.innerHTML = "<p style='text-align:center; padding:15px;'>Memuat data pengurus...</p>";

  const { data, error } = await supabaseClient
    .from("pengurus")
    .select("*")
    .order("id", { ascending: true });

  if (error) {
    daftarPengurus.innerHTML = `
      <p style="color:#800020; text-align:center;">Gagal memuat data: ${error.message}</p>
      <button class="menu-button secondary-button" onclick="kembaliKeMenu()">
        <div class="button-text"><strong>← Kembali ke Menu</strong></div>
      </button>
    `;
    return;
  }

  let html = `
    <button class="menu-button secondary-button" onclick="kembaliKeMenu()">
      <div class="button-text" style="text-align:center;">
        <strong>← Kembali ke Menu</strong>
        <small>Total: ${data.length} pengurus</small>
      </div>
    </button>
  `;

  data.forEach((p) => {
    const foto = getFotoUrl(p);
    html += `
      <div class="pengurus-item" style="background:#f8f5f6; border:1px solid #eee7e9; display:flex; align-items:center; gap:12px;">
        ${foto ? `<img src="${foto}" alt="${p.nama || '-'}" onerror="this.style.display='none'" style="width:46px; height:46px; border-radius:50%; object-fit:cover; border:2px solid #800020; flex-shrink:0;">` : ""}
        <div>
          <strong style="color:#242124; display:block;">${p.nama || "-"}</strong>
          <small style="color:#777177; opacity:1;">ID: ${p.id} • ${p.jabatan || "Anggota"}</small>
        </div>
      </div>
    `;
  });

  daftarPengurus.innerHTML = html;
});

// ==========================================
// 2. MENU SCAN ABSENSI (QR CODE + KEGIATAN)
// ==========================================
scanBtn.addEventListener("click", async () => {
  sembunyikanSemua();
  scanContainer.style.display = "block";
  scanContainer.innerHTML = "<p style='text-align:center; padding:15px;'>Memuat daftar kegiatan & kamera...</p>";

  const { data: listKegiatan } = await supabaseClient
    .from("kegiatan")
    .select("*")
    .order("tanggal", { ascending: false });

  const optKegiatan = (listKegiatan || []).length > 0
    ? listKegiatan.map(k => `<option value="${k.id}">${k.nama_kegiatan} (${k.tanggal || "-"})</option>`).join("")
    : `<option value="">-- Belum ada kegiatan --</option>`;

  scanContainer.innerHTML = `
    <button class="menu-button secondary-button" onclick="tutupScanner()">
      <div class="button-text" style="text-align:center;">
        <strong>← Kembali ke Menu</strong>
        <small>Matikan kamera</small>
      </div>
    </button>
    <div style="margin-bottom:10px;">
      <label style="font-size:12px; font-weight:bold; display:block; margin-bottom:4px; color:#800020;">Pilih Kegiatan yang Sedang Berlangsung:</label>
      <select id="scanKegiatan" style="width:100%; padding:10px; border-radius:8px; border:1px solid #800020; font-family:inherit;">
        ${optKegiatan}
      </select>
    </div>
    <div id="reader" style="width:100%; border-radius:14px; overflow:hidden; margin:12px 0;"></div>
    <div id="scanResult" style="text-align:center; font-size:13px; padding:10px; border-radius:10px; background:#f8f5f6;">
      Arahkan kamera ke QR Code pengurus.
    </div>
  `;

  html5QrCode = new Html5Qrcode("reader");
  html5QrCode.start(
    { facingMode: "environment" },
    { fps: 15 },
    onScanSuccess
  ).catch((err) => {
    document.getElementById("scanResult").innerHTML = `<span style="color:#800020;">Gagal membuka kamera: ${err}</span>`;
  });
});

async function onScanSuccess(decodedText) {
  if (sedangProsesScan) return;
  sedangProsesScan = true;

  const resultBox = document.getElementById("scanResult");
  const idPengurus = decodedText.trim();
  const idKegiatan = document.getElementById("scanKegiatan")?.value || null;
  resultBox.innerHTML = `Memeriksa ID: <strong>${idPengurus}</strong>...`;

  const { data: pengurus, error: errPengurus } = await supabaseClient
    .from("pengurus")
    .select("*")
    .eq("id", idPengurus)
    .maybeSingle();

  if (errPengurus || !pengurus) {
    resultBox.innerHTML = `<span style="color:#800020;"><strong>Gagal!</strong> QR "${idPengurus}" tidak ditemukan di data pengurus.</span>`;
    setTimeout(() => { sedangProsesScan = false; }, 2500);
    return;
  }

  const { error: errAbsen } = await supabaseClient
    .from("absensi")
    .insert([{ id_pengurus: pengurus.id, id_kegiatan: idKegiatan }]);

  const foto = getFotoUrl(pengurus);
  if (errAbsen) {
    resultBox.innerHTML = `<span style="color:#800020;"><strong>${pengurus.nama}</strong> dikenali, tapi gagal simpan absen: ${errAbsen.message}</span>`;
  } else {
    resultBox.innerHTML = `
      <div style="display:flex; flex-direction:column; align-items:center; gap:8px;">
        ${foto ? `<img src="${foto}" alt="${pengurus.nama}" onerror="this.style.display='none'" style="width:72px; height:72px; border-radius:50%; object-fit:cover; border:3px solid #0a7d34;">` : ""}
        <span style="color:#0a7d34;">
          <strong>Absen Berhasil!</strong><br>
          ${pengurus.nama} (${pengurus.jabatan || "Anggota"})
        </span>
      </div>
    `;
  }

  setTimeout(() => { sedangProsesScan = false; }, 3000);
}

// ==========================================
// 3. MENU AJUKAN IZIN (PENGURUS)
// ==========================================
if (izinBtn) {
  izinBtn.addEventListener("click", async () => {
    sembunyikanSemua();
    izinContainer.style.display = "block";
    izinContainer.innerHTML = "<p style='text-align:center; padding:15px;'>Memuat form izin...</p>";

    const [{ data: listPengurus }, { data: listKegiatan }] = await Promise.all([
      supabaseClient.from("pengurus").select("*").order("nama", { ascending: true }),
      supabaseClient.from("kegiatan").select("*").order("tanggal", { ascending: false })
    ]);

    const optPengurus = (listPengurus || []).map(p => `<option value="${p.id}">${p.nama}</option>`).join("");
    const optKegiatan = (listKegiatan || []).length > 0
      ? listKegiatan.map(k => `<option value="${k.id}">${k.nama_kegiatan} (${k.tanggal || "-"})</option>`).join("")
      : `<option value="">Belum ada kegiatan</option>`;

    izinContainer.innerHTML = `
      <button class="menu-button secondary-button" onclick="kembaliKeMenu()">
        <div class="button-text" style="text-align:center;"><strong>← Kembali ke Menu</strong></div>
      </button>
      <div style="background:#f8f5f6; border:1px solid #eee7e9; border-radius:14px; padding:16px; display:flex; flex-direction:column; gap:10px;">
        <h3 style="margin:0 0 4px; color:#800020; font-size:16px;">Form Pengajuan Izin</h3>
        <label style="font-size:12px; font-weight:bold;">Nama Pengurus</label>
        <select id="izinPengurus" style="padding:10px; border-radius:8px; border:1px solid #ccc;">${optPengurus}</select>

        <label style="font-size:12px; font-weight:bold;">Kegiatan</label>
        <select id="izinKegiatan" style="padding:10px; border-radius:8px; border:1px solid #ccc;">${optKegiatan}</select>

        <label style="font-size:12px; font-weight:bold;">Jenis Izin</label>
        <select id="izinJenis" onchange="ubahLabelAlasan()" style="padding:10px; border-radius:8px; border:1px solid #ccc;">
          <option value="Sakit">Sakit</option>
          <option value="Acara">Acara</option>
        </select>

        <label id="labelAlasan" style="font-size:12px; font-weight:bold;">Keterangan (Sakit apa?)</label>
        <textarea id="izinAlasan" rows="3" placeholder="Contoh: Demam / flu / dirawat..." style="padding:10px; border-radius:8px; border:1px solid #ccc; font-family:inherit;"></textarea>

        <button class="menu-button primary-button" style="margin-top:6px;" onclick="kirimIzin()">
          <div class="button-text" style="text-align:center;"><strong>Kirim Pengajuan Izin</strong></div>
        </button>
        <div id="izinStatus" style="text-align:center; font-size:13px;"></div>
      </div>
    `;
  });
}

function ubahLabelAlasan() {
  const jenis = document.getElementById("izinJenis").value;
  const label = document.getElementById("labelAlasan");
  const textarea = document.getElementById("izinAlasan");

  if (jenis === "Sakit") {
    label.textContent = "Keterangan (Sakit apa?)";
    textarea.placeholder = "Contoh: Demam / flu / dirawat...";
  } else {
    label.textContent = "Keterangan (Acara apa / ke mana?)";
    textarea.placeholder = "Contoh: Acara keluarga di luar kota / kuliah praktikum...";
  }
}

async function kirimIzin() {
  const id_pengurus = document.getElementById("izinPengurus").value;
  const id_kegiatan = document.getElementById("izinKegiatan").value || null;
  const jenis = document.getElementById("izinJenis").value;
  const alasan = document.getElementById("izinAlasan").value.trim();
  const statusEl = document.getElementById("izinStatus");

  if (!alasan) {
    statusEl.innerHTML = `<span style="color:#800020;">Keterangan wajib diisi.</span>`;
    return;
  }

  statusEl.innerHTML = "Mengirim...";
  const { error } = await supabaseClient.from("pengajuan_izin").insert([{
    id_pengurus,
    id_kegiatan,
    jenis,
    alasan,
    status: "Pending"
  }]);

  if (error) {
    statusEl.innerHTML = `<span style="color:#800020;">Gagal: ${error.message}</span>`;
  } else {
    statusEl.innerHTML = `<span style="color:#0a7d34;"><strong>Berhasil!</strong> Pengajuan izin sudah masuk.</span>`;
    document.getElementById("izinAlasan").value = "";
  }
}

// ==========================================
// 4. MENU ADMINISTRATOR
// ==========================================
adminBtn.addEventListener("click", () => {
  const inputPin = prompt("Masukkan PIN Administrator:");
  if (inputPin === null) return;
  if (inputPin !== PIN_ADMIN) {
    alert("PIN salah! Akses ditolak.");
    return;
  }
  tampilkanRekapAdmin();
});

async function tampilkanRekapAdmin() {
  sembunyikanSemua();
  adminContainer.style.display = "block";
  adminContainer.innerHTML = "<p style='text-align:center; padding:15px;'>Memuat panel admin...</p>";

  const [
    { data: listAbsensi },
    { data: listPengurus },
    { data: listIzin },
    { data: listKegiatan }
  ] = await Promise.all([
    supabaseClient.from("absensi").select("*").order("id", { ascending: false }),
    supabaseClient.from("pengurus").select("*"),
    supabaseClient.from("pengajuan_izin").select("*").order("id", { ascending: false }),
    supabaseClient.from("kegiatan").select("*").order("tanggal", { ascending: false })
  ]);

  const mapPengurus = {};
  (listPengurus || []).forEach(p => { mapPengurus[p.id] = p; });
  const mapKegiatan = {};
  (listKegiatan || []).forEach(k => { mapKegiatan[k.id] = k; });

  let html = `
    <div style="display:flex; gap:8px; margin-bottom:12px;">
      <button class="menu-button secondary-button" style="margin-bottom:0;" onclick="kembaliKeMenu()">
        <div class="button-text" style="text-align:center;"><strong>← Menu</strong></div>
      </button>
      <button class="menu-button primary-button" style="margin-bottom:0;" onclick="tampilkanRekapAdmin()">
        <div class="button-text" style="text-align:center;"><strong>↻ Refresh</strong></div>
      </button>
    </div>

    <!-- TAMBAH KEGIATAN -->
    <div style="background:#f8f5f6; border:1px solid #eee7e9; border-radius:12px; padding:12px; margin-bottom:12px;">
      <strong style="color:#800020; display:block; margin-bottom:8px;">+ Tambah Kegiatan Baru</strong>
      <input id="kegNama" type="text" placeholder="Nama kegiatan (misal: Rapat Rutin)" style="width:100%; box-sizing:border-box; padding:8px; margin-bottom:6px; border-radius:8px; border:1px solid #ccc;">
      <input id="kegTanggal" type="date" style="width:100%; box-sizing:border-box; padding:8px; margin-bottom:6px; border-radius:8px; border:1px solid #ccc;">
      <input id="kegLokasi" type="text" placeholder="Lokasi" style="width:100%; box-sizing:border-box; padding:8px; margin-bottom:6px; border-radius:8px; border:1px solid #ccc;">
      <button onclick="tambahKegiatan()" style="width:100%; padding:8px; background:#800020; color:#fff; border:none; border-radius:8px; font-weight:bold; cursor:pointer;">Simpan Kegiatan</button>
    </div>

    <!-- DAFTAR IZIN MASUK -->
    <div style="background:#f8f5f6; border:1px solid #eee7e9; border-radius:12px; padding:12px; margin-bottom:12px;">
      <strong style="color:#800020; display:block; margin-bottom:8px;">Pengajuan Izin (${(listIzin || []).length})</strong>
      <div style="display:flex; flex-direction:column; gap:8px; max-height:180px; overflow-y:auto;">
        ${(listIzin || []).length === 0 ? `<small style="color:#777;">Belum ada pengajuan izin.</small>` :
          (listIzin || []).map(i => {
            const p = mapPengurus[i.id_pengurus];
            const k = mapKegiatan[i.id_kegiatan];
            const warnaStatus = i.status === "Disetujui" ? "#0a7d34" : (i.status === "Ditolak" ? "#b91c1c" : "#b45309");
            return `
              <div style="background:#fff; border:1px solid #eee; border-radius:8px; padding:8px; font-size:12px;">
                <strong>${p ? p.nama : 'ID ' + i.id_pengurus}</strong> • ${i.jenis || 'Izin'}
                <div style="color:#555;">${k ? k.nama_kegiatan + ' — ' : ''}${i.alasan || '-'}</div>
                <div style="display:flex; justify-content:space-between; align-items:center; margin-top:6px;">
                  <strong style="color:${warnaStatus};">${i.status || 'Pending'}</strong>
                  <div style="display:flex; gap:4px;">
                    <button onclick="ubahStatusIzin(${i.id}, 'Disetujui')" style="padding:4px 8px; background:#0a7d34; color:#fff; border:none; border-radius:6px; cursor:pointer;">Setujui</button>
                    <button onclick="ubahStatusIzin(${i.id}, 'Ditolak')" style="padding:4px 8px; background:#b91c1c; color:#fff; border:none; border-radius:6px; cursor:pointer;">Tolak</button>
                  </div>
                </div>
              </div>
            `;
          }).join("")
        }
      </div>
    </div>

    <!-- REKAP ABSENSI -->
    <div style="background:#f4e4e8; color:#800020; padding:10px; border-radius:10px; text-align:center; font-size:13px; margin-bottom:8px;">
      <strong>Total Kehadiran Tercatat: ${(listAbsensi || []).length}</strong>
    </div>
    <div style="display:flex; flex-direction:column; gap:8px; max-height:240px; overflow-y:auto;">
  `;

  if ((listAbsensi || []).length === 0) {
    html += `<p style="text-align:center; color:#777177; font-size:13px;">Belum ada data absensi masuk.</p>`;
  } else {
    listAbsensi.forEach((a) => {
      const p = mapPengurus[a.id_pengurus];
      const k = mapKegiatan[a.id_kegiatan];
      const nama = p ? p.nama : `ID: ${a.id_pengurus}`;
      const jabatan = p ? (p.jabatan || "Anggota") : "-";
      const namaKeg = k ? k.nama_kegiatan : "";
      const waktu = a.created_at ? new Date(a.created_at).toLocaleString("id-ID") : "";
      const foto = getFotoUrl(p);

      html += `
        <div class="pengurus-item" style="background:#f8f5f6; border:1px solid #eee7e9; padding:10px; display:flex; align-items:center; gap:10px;">
          ${foto ? `<img src="${foto}" alt="${nama}" onerror="this.style.display='none'" style="width:40px; height:40px; border-radius:50%; object-fit:cover; border:2px solid #800020; flex-shrink:0;">` : ""}
          <div>
            <strong style="color:#242124; font-size:14px; display:block;">${nama}</strong>
            <small style="color:#777177; opacity:1;">${jabatan}${namaKeg ? " • " + namaKeg : ""}${waktu ? " • " + waktu : ""}</small>
          </div>
        </div>
      `;
    });
  }

  html += `</div>`;
  adminContainer.innerHTML = html;
}

async function tambahKegiatan() {
  const nama_kegiatan = document.getElementById("kegNama").value.trim();
  const tanggal = document.getElementById("kegTanggal").value || null;
  const lokasi = document.getElementById("kegLokasi").value.trim();

  if (!nama_kegiatan) {
    alert("Nama kegiatan wajib diisi!");
    return;
  }

  const { error } = await supabaseClient.from("kegiatan").insert([{ nama_kegiatan, tanggal, lokasi }]);
  if (error) {
    alert("Gagal menambah kegiatan: " + error.message);
  } else {
    alert("Kegiatan berhasil ditambahkan!");
    tampilkanRekapAdmin();
  }
}

async function ubahStatusIzin(id, status) {
  const { error } = await supabaseClient.from("pengajuan_izin").update({ status }).eq("id", id);
  if (error) {
    alert("Gagal memperbarui status: " + error.message);
  } else {
    tampilkanRekapAdmin();
  }
}

// ==========================================
// 5. NAVIGASI BANTU
// ==========================================
function sembunyikanSemua() {
  menuUtama.style.display = "none";
  daftarPengurus.style.display = "none";
  scanContainer.style.display = "none";
  if (izinContainer) izinContainer.style.display = "none";
  adminContainer.style.display = "none";
}

function tutupScanner() {
  if (html5QrCode) {
    html5QrCode.stop().then(() => {
      html5QrCode.clear();
      html5QrCode = null;
    }).catch(() => {});
  }
  kembaliKeMenu();
}

function kembaliKeMenu() {
  sembunyikanSemua();
  menuUtama.style.display = "block";
}