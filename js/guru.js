/* TRYOUT TKA MI HUSNAYAIN SLEMAN — halaman guru */
(function () {
  'use strict';
  var C = window.UJIAN_CONFIG || {};
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(t) { return esc(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\{(\d+)\/(\d+)\}/g, '<span class="frac"><span class="n">$1</span><span class="d">$2</span></span>').replace(/\n/g, '<br>'); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function hms(s) { var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return (h ? h + ' j ' : '') + m + ' mnt'; }
  function num(x) { return String(Math.round(x * 10) / 10).replace('.', ','); }

  var D = null, PIN = '', PK = '', tab = 'paket', auto = 0, urut = { k: 'nilai', d: -1 }, filterKelas = '';
  var modePDF = 'lengkap';
  var modeWA = 'keduanya', linkCache = {}, TERKIRIM = {};
  try { TERKIRIM = JSON.parse(localStorage.getItem('g_wa_kirim') || '{}') || {}; } catch (e) { TERKIRIM = {}; }

  /* Penanda "WA ortu sudah dibuka" disimpan juga di server (kolom wa_dibuka sheet Hasil)
     agar tanda ✓ sama di semua perangkat. localStorage hanya cadangan lokal. */
  function gabungTerkirimServer(Dx, migrasi) {
    if (!Dx) return;
    var server = {}, berubah = false;
    function gab(pk, nisn, w) { w = Number(w) || 0; if (!w) return; var k = pk + '|' + nisn; server[k] = w; if (!TERKIRIM[k] || w > TERKIRIM[k]) { TERKIRIM[k] = w; berubah = true; } }
    (Dx.hasil || []).forEach(function (h) { gab(Dx.pk, h.nisn, h.wa_dibuka); });
    ((Dx.riwayat && Dx.riwayat.siswa) || []).forEach(function (s) { var m = s.wa_dibuka || {}; for (var pk in m) gab(pk, s.nisn, m[pk]); });
    if (berubah) { try { localStorage.setItem('g_wa_kirim', JSON.stringify(TERKIRIM)); } catch (e) {} }
    if (migrasi) { // penanda lama yang hanya ada di perangkat ini -> naikkan ke server
      var kirim = [];
      for (var k in TERKIRIM) if (!server[k]) { var p = k.split('|'); if (p.length === 2) kirim.push({ nisn: p[1], pk: p[0], waktu: TERKIRIM[k] }); }
      if (kirim.length) api('guru_wa_tandai', { items: kirim }).catch(function () {});
    }
  }

  function api(action, data) {
    if (!C.API_URL) return Promise.reject(new Error('Alamat server belum diatur (js/config.js).'));
    var b = { action: action, pin: PIN }; for (var k in (data || {})) b[k] = data[k];
    return fetch(C.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(b) })
      .then(function (r) { return r.json(); }).catch(function () { throw new Error('Tidak bisa terhubung ke server.'); });
  }
  function toast(m) { var t = document.createElement('div'); t.className = 'toast'; t.style.bottom = '30px'; t.textContent = m; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2800); }

  function jalankan(btn, fn, jenis) { // jalankan tugas PDF dengan tombol terkunci + pesan
    var t0 = btn.textContent; btn.disabled = true; btn.textContent = 'Menyiapkan…';
    Promise.resolve().then(fn).then(function (nama) { toast((jenis || 'PDF') + ' diunduh: ' + nama); })
      .catch(function (e) { toast(e && e.message ? e.message : 'Gagal membuat file.'); })
      .then(function () { btn.disabled = false; btn.textContent = t0; });
  }
  function simpanCSV(rows, nama) {
    var csv = '\ufeff' + rows.map(function (r) { return r.map(function (v) { v = String(v == null ? '' : v); return /[",;\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }).join('\r\n');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = nama; document.body.appendChild(a); a.click(); a.remove();
  }
  function tglStr() { var d = new Date(); return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }

  /* ---------- masuk ---------- */
  $('#g-form').onsubmit = function (e) {
    e.preventDefault(); PIN = $('#pin').value.trim();
    var m = $('#g-msg'); m.hidden = true;
    muat().then(function () { try { sessionStorage.setItem('g_pin', PIN); } catch (x) {} }).catch(function (er) { m.hidden = false; m.textContent = er.message; });
  };
  $('#g-out').onclick = function () { try { sessionStorage.removeItem('g_pin'); } catch (x) {} location.reload(); };
  $('#g-ref').onclick = function () { linkCache = {}; DPK = {}; muat().then(function () { toast('Data diperbarui'); }).catch(function (e) { toast(e.message); }); };
  $$('#g-tabs button').forEach(function (b) { b.onclick = function () { gantiTab(b.dataset.t); }; });
  $('#g-pk').onchange = function () { PK = this.value; muat().catch(function (e) { toast(e.message); }); };

  function muat() {
    return api('guru', { pk: PK }).then(function (r) {
      if (!r.ok) throw new Error(r.error || 'Gagal.');
      D = r; PK = r.pk || ''; gabungTerkirimServer(r, true); $('#g-login').hidden = true; $('#g-app').hidden = false;
      $('#g-judul').textContent = r.pengaturan.judul;
      $('#g-sub').textContent = r.kosong ? 'Belum ada paket' : [r.pengaturan.pk, r.pengaturan.mapel, r.pengaturan.paket, 'KKM ' + r.pengaturan.kkm].filter(Boolean).join(' · ');
      var sp = $('#g-pk'); sp.innerHTML = r.paket_list.map(function (p) { return '<option value="' + esc(p.pk) + '"' + (p.pk === PK ? ' selected' : '') + '>' + esc(p.pk) + (p.status === 'arsip' ? ' (arsip)' : '') + '</option>'; }).join('');
      document.title = 'Guru — ' + r.pengaturan.judul;
      render();
    });
  }
  function gantiTab(t) {
    tab = t; $$('#g-tabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.t === t); });
    ['paket', 'pantau', 'rekap', 'analisis', 'riwayat', 'atur'].forEach(function (x) { $('#t-' + x).hidden = x !== t; });
    clearInterval(auto);
    if (t === 'pantau') auto = setInterval(function () { if (!document.hidden) muat().catch(function () {}); }, 20000);
    render();
  }
  function render() { if (!D) return; ({ paket: rPaket, pantau: rPantau, rekap: rRekap, analisis: rAnalisis, riwayat: rRiwayat, atur: rAtur })[tab](); }

  /* ---------- pemantauan ---------- */
  function rPantau() {
    var s = D.siswa, b = s.filter(function (x) { return x.status === 'belum'; }).length, k = s.filter(function (x) { return x.status === 'berlangsung'; }).length, d = s.filter(function (x) { return x.status === 'selesai'; }).length;
    var h = '<div class="cards"><div class="stat"><b>' + s.length + '</b><span>Peserta</span></div><div class="stat"><b>' + b + '</b><span>Belum mulai</span></div><div class="stat"><b>' + k + '</b><span>Sedang mengerjakan</span></div><div class="stat"><b>' + d + '</b><span>Sudah selesai</span></div></div>';
    h += '<div class="row"><select id="f-kelas">' + kelasOpt() + '</select><span class="small">Diperbarui otomatis tiap 20 detik di tab ini. Paket <b>' + esc(PK) + '</b>: <b>' + (KEADAAN[D.pengaturan.keadaan] || '') + '</b></span></div>';
    h += '<div class="tw"><table class="t"><tr><th>No</th><th>Nama</th><th>Kelas</th><th>Status</th><th class="n">Terisi</th><th class="n">Sisa waktu</th><th class="n">Keluar layar</th><th class="n">Nilai</th><th class="noprint"></th></tr>';
    s.filter(function (x) { return !filterKelas || x.kelas === filterKelas; }).forEach(function (x, i) {
      var tg = x.status === 'selesai' ? '<span class="tag ok">Selesai</span>' : x.status === 'berlangsung' ? '<span class="tag w">Mengerjakan</span>' : '<span class="tag">Belum</span>';
      h += '<tr><td>' + (i + 1) + '</td><td>' + esc(x.nama) + '</td><td>' + esc(x.kelas) + '</td><td>' + tg + '</td><td class="n">' + (x.status === 'belum' ? '' : x.terisi + '/' + D.soal.length) + '</td><td class="n">' + (x.sisa_detik != null ? hms(x.sisa_detik) : '') + '</td><td class="n">' + (x.keluar ? '<span class="tag ' + (x.keluar >= 3 ? 'b' : 'w') + '">' + x.keluar + '×</span>' : '') + '</td><td class="n">' + (x.nilai != null ? '<b>' + num(x.nilai) + '</b>' : '') + '</td><td class="noprint">' + (x.status !== 'belum' ? '<button class="btn sm line" data-reset="' + x.nisn + '">Reset</button>' : '') + '</td></tr>';
    });
    $('#t-pantau').innerHTML = h + '</table></div><p class="small">Reset = hapus hasil <b>paket ini saja</b> dan izinkan siswa mengulang (paket lain tidak terpengaruh; mis. HP rusak sebelum terkirim, atau salah orang).</p>';
    $('#f-kelas').onchange = function () { filterKelas = this.value; rPantau(); };
    $$('[data-reset]', $('#t-pantau')).forEach(function (b) {
      b.onclick = function () {
        var s0 = D.siswa.filter(function (x) { return x.nisn === b.dataset.reset; })[0];
        if (!confirm('Reset ujian ' + s0.nama + '? Jawaban dan nilai siswa ini dihapus, dan ia dapat mengulang dari awal.')) return;
        api('guru_reset', { nisn: s0.nisn, pk: PK }).then(function (r) { if (!r.ok) throw new Error(r.error); return muat(); }).then(function () { toast('Direset: ' + s0.nama); }).catch(function (e) { toast(e.message); });
      };
    });
  }
  function kelasOpt() {
    var ks = []; D.siswa.forEach(function (x) { if (ks.indexOf(x.kelas) < 0) ks.push(x.kelas); }); ks.sort();
    return '<option value="">Semua kelas</option>' + ks.map(function (k) { return '<option' + (k === filterKelas ? ' selected' : '') + '>' + esc(k) + '</option>'; }).join('');
  }

  /* ---------- rekap ---------- */
  function rRekap() {
    var kkm = D.pengaturan.kkm, rows = D.siswa.filter(function (x) { return !filterKelas || x.kelas === filterKelas; });
    var hm = {}; D.hasil.forEach(function (x) { hm[x.nisn] = x; });
    var done = rows.filter(function (x) { return x.nilai != null; }), nil = done.map(function (x) { return x.nilai; });
    var avg = nil.length ? nil.reduce(function (a, b) { return a + b; }, 0) / nil.length : 0;
    var h = '<div class="cards"><div class="stat"><b>' + done.length + '/' + rows.length + '</b><span>Sudah selesai</span></div><div class="stat"><b>' + (nil.length ? num(avg) : '-') + '</b><span>Rata-rata</span></div><div class="stat"><b>' + (nil.length ? num(Math.max.apply(null, nil)) : '-') + '</b><span>Tertinggi</span></div><div class="stat"><b>' + (nil.length ? num(Math.min.apply(null, nil)) : '-') + '</b><span>Terendah</span></div><div class="stat"><b>' + nil.filter(function (v) { return v >= kkm; }).length + '</b><span>Tuntas (≥ ' + kkm + ')</span></div></div>';
    h += '<div class="row"><select id="f-kelas">' + kelasOpt() + '</select><button class="btn sm" id="b-csv">Unduh Excel</button><button class="btn sm sec" id="b-print">Cetak</button><button class="btn sm line" id="b-sheet">Perbarui sheet paket ini</button></div>';
    h += '<div class="row noprint"><b style="font-size:14px">PDF jawaban siswa:</b><select id="f-mode"><option value="lengkap"' + (modePDF === 'lengkap' ? ' selected' : '') + '>Lengkap (soal + gambar + pembahasan)</option><option value="ringkas"' + (modePDF === 'ringkas' ? ' selected' : '') + '>Ringkas (tabel jawaban &amp; kunci)</option></select><button class="btn sm" id="b-pdfall">Unduh PDF semua siswa' + (filterKelas ? ' kelas ' + esc(filterKelas) : '') + '</button></div><div class="row noprint"><b style="font-size:14px">Peta belajar (insight per anak):</b><button class="btn sm sec" id="b-petaall">Unduh Peta Belajar semua siswa' + (filterKelas ? ' kelas ' + esc(filterKelas) : '') + ' (PDF)</button></div><p class="small noprint" style="margin-top:-4px">Peta Belajar: materi yang sudah dikuasai dan yang perlu diperkuat, plus panduan untuk guru, orang tua, dan siswa. Satu siswa = 1-2 halaman. Tombol "Peta" ada di tiap baris. Isi jawaban yang dipilih siswa, kunci yang benar, dan skor tiap soal. Untuk satu siswa, pakai tombol PDF di barisnya. Mode Lengkap + semua siswa menghasilkan file besar; pilih Ringkas bila ingin cepat.</p>';
    h += toolbarWA(rows);
    var arr = rows.map(function (x) { var r = hm[x.nisn]; return { x: x, r: r, nilai: x.nilai == null ? -1 : x.nilai }; });
    arr.sort(function (a, b) { var k = urut.k; var va = k === 'nama' ? a.x.nama : k === 'kelas' ? a.x.kelas + a.x.nama : a.nilai, vb = k === 'nama' ? b.x.nama : k === 'kelas' ? b.x.kelas + b.x.nama : b.nilai; return (va > vb ? 1 : va < vb ? -1 : 0) * urut.d; });
    h += '<div class="tw"><table class="t"><tr><th>No</th><th class="s" data-s="nama">Nama</th><th class="s" data-s="kelas">Kelas</th><th>NISN</th><th class="s n" data-s="nilai">Nilai ▾</th><th class="n">Durasi</th><th class="n">Keluar</th><th>Kode</th><th>Ket.</th><th class="noprint">WA Ortu</th><th class="noprint"></th></tr>';
    arr.forEach(function (o, i) {
      var x = o.x, r = o.r, ket = x.nilai == null ? '<span class="tag">' + (x.status === 'berlangsung' ? 'Mengerjakan' : 'Belum') + '</span>' : (x.nilai >= kkm ? '<span class="tag ok">Tuntas</span>' : '<span class="tag b">Belum tuntas</span>') + (r && r.terlambat ? ' <span class="tag w">Terlambat</span>' : '') + (r && r.uraian_belum > 0 ? ' <span class="tag w">Uraian belum dinilai: ' + r.uraian_belum + '</span>' : '');
      h += '<tr><td>' + (i + 1) + '</td><td>' + esc(x.nama) + '</td><td>' + esc(x.kelas) + '</td><td>' + esc(x.nisn) + '</td><td class="n"><b>' + (x.nilai != null ? num(x.nilai) : '') + '</b></td><td class="n">' + (r ? num(r.durasi_menit) + ' mnt' : '') + '</td><td class="n">' + (r ? r.keluar : '') + '</td><td>' + (r ? esc(r.kode) : '') + '</td><td>' + ket + '</td><td class="noprint">' + waSel(x) + '</td><td class="noprint" style="white-space:nowrap">' + (r ? '<button class="btn sm line" data-uraian="' + esc(x.nisn) + '">Uraian</button> <button class="btn sm line" data-pdf="' + esc(x.nisn) + '">PDF</button> <button class="btn sm line" data-peta="' + esc(x.nisn) + '">Peta</button> <button class="btn sm" style="background:var(--ok);border-color:var(--ok);color:#fff" data-wa="' + esc(x.nisn) + '">Kirim WA</button>' : '') + (adaHasil(x.nisn) ? ' <button class="btn sm line" style="color:var(--ok);border-color:var(--ok)" data-wag="' + esc(x.nisn) + '">Semua mapel</button>' : '') + '</td></tr>';
    });
    $('#t-rekap').innerHTML = h + '</table></div>';
    $('#f-kelas').onchange = function () { filterKelas = this.value; rRekap(); };
    $$('th.s', $('#t-rekap')).forEach(function (th) { th.onclick = function () { urut = { k: th.dataset.s, d: urut.k === th.dataset.s ? -urut.d : (th.dataset.s === 'nilai' ? -1 : 1) }; rRekap(); }; });
    $('#b-print').onclick = function () { window.print(); };
    $('#f-mode').onchange = function () { modePDF = this.value; };
    $$('[data-pdf]', $('#t-rekap')).forEach(function (b) {
      b.onclick = function () {
        var rec = hm[b.dataset.pdf]; if (!rec) return;
        jalankan(b, function () { return window.UjianPDF.hasilPDF(D, [rec], { mode: modePDF, gambarDir: C.GAMBAR_DIR }); });
      };
    });
    $$('[data-uraian]', $('#t-rekap')).forEach(function (b) {
      b.onclick = function () {
        var o = arr.filter(function (z) { return z.x.nisn === b.dataset.uraian; })[0];
        if (o && o.r) nilaiUraian(o.x, o.r);
      };
    });
    $$('[data-peta]', $('#t-rekap')).forEach(function (b) {
      b.onclick = function () {
        var rec = hm[b.dataset.peta]; if (!rec) return;
        jalankan(b, function () { return window.UjianPDF.petaPDF(D, [rec], {}); });
      };
    });
    $('#b-petaall').onclick = function () {
      var daftar = arr.map(function (o) { return o.r; }).filter(Boolean);
      var nm = 'peta-belajar-' + PK.toLowerCase() + '-' + (filterKelas ? filterKelas.toLowerCase() : 'semua') + '-' + tglStr() + '.pdf';
      jalankan(this, function () { return window.UjianPDF.petaPDF(D, daftar, { namaFile: nm }); });
    };
    $('#b-pdfall').onclick = function () {
      var daftar = arr.map(function (o) { return o.r; }).filter(Boolean);
      var nm = 'hasil-' + PK.toLowerCase() + '-' + (filterKelas ? filterKelas.toLowerCase() : 'semua') + '-' + modePDF + '-' + tglStr() + '.pdf';
      jalankan(this, function () { return window.UjianPDF.hasilPDF(D, daftar, { mode: modePDF, gambarDir: C.GAMBAR_DIR, namaFile: nm }); });
    };
    $('#b-csv').onclick = function () { jalankan(this, function () { return window.UjianExcel.rekapNilai(D, arr, { kelas: filterKelas }); }, 'Excel'); };
    $('#b-sheet').onclick = function () { api('guru_tulis_sheet', { pk: PK }).then(function (r) { toast(r.ok ? 'Sheet "Rekap ' + PK + '" & "Analisis ' + PK + '" diperbarui' : r.error); }).catch(function (e) { toast(e.message); }); };

    /* ---- WhatsApp orang tua ---- */
    $('#f-wa').onchange = function () { modeWA = this.value; };
    $$('[data-wa]', $('#t-rekap')).forEach(function (b) {
      b.onclick = function () {
        var o = arr.filter(function (z) { return z.x.nisn === b.dataset.wa; })[0];
        kirimWA(o.x, o.r, b, function () { if (tab === 'rekap') rRekap(); });
      };
    });
    $$('[data-waedit]', $('#t-rekap')).forEach(function (b) {
      b.onclick = function () { var x = D.siswa.filter(function (z) { return z.nisn === b.dataset.waedit; })[0]; ubahWA(x).then(function () { rRekap(); }); };
    });
    $('#b-wamassal').onclick = function () { massal(arr); };
    $('#b-wagab').onclick = function () { massalGab(); };
    $$('[data-wag]', $('#t-rekap')).forEach(function (b) {
      b.onclick = function () {
        var x = D.siswa.filter(function (z) { return z.nisn === b.dataset.wag; })[0];
        kirimGab(x, pakGab(), b, function () { if (tab === 'rekap') rRekap(); });
      };
    });
    $('#b-watpl').onclick = function () { jalankan(this, function () { return window.UjianExcel.templateWA(D); }, 'Template'); };
    $('#b-waup').onclick = function () { $('#i-waup').click(); };
    $('#i-waup').onchange = function () {
      var f = this.files[0]; this.value = ''; if (!f) return;
      toast('Membaca file…');
      window.UjianExcel.bacaWA(f).then(function (rows2) {
        if (!rows2.length) throw new Error('Tidak ada nomor yang terisi di file.');
        return api('guru_wa_simpan', { data: rows2 });
      }).then(function (r) {
        if (!r.ok) throw new Error(r.error || 'Gagal menyimpan.');
        return muat().then(function () {
          toast(r.tersimpan + ' nomor tersimpan' + (r.salah.length ? ', ' + r.salah.length + ' tidak valid' : ''));
          var p = [];
          if (r.salah.length) p.push('Nomor tidak valid (perbaiki lalu unggah ulang):\n' + r.salah.slice(0, 15).join('\n') + (r.salah.length > 15 ? '\n…' : ''));
          if (r.tidak_ditemukan.length) p.push('NISN tidak ada di sheet Siswa:\n' + r.tidak_ditemukan.slice(0, 15).join('\n'));
          if (p.length) alert(p.join('\n\n'));
        });
      }).catch(function (e) { toast(e && e.message ? e.message : 'Gagal membaca file.'); });
    };
  }

  /* ---------- usulan skor uraian dari kata kunci ----------
     Kolom kunci soal uraian berisi grup kata kunci: grup dipisah ";", alternatif
     dalam satu grup dipisah "|". Satu alternatif yang cocok = grup terpenuhi;
     alternatif yang sudah dipakai satu grup tidak dihitung lagi untuk grup lain
     (agar grup "slot" yang isinya sama tetap butuh unsur yang berbeda).
     Skor usulan = (grup cocok / total grup) x bobot, dibulatkan ke 0,5 terdekat.
     Ini hanya usulan untuk mempercepat; guru tetap memfinalkan skor. */
  function normTeks(s) {
    return String(s == null ? '' : s).toLowerCase()
      .replace(/−/g, '-')
      .replace(/(\d),(\d)/g, '$1.$2')
      .replace(/\{/g, ' ').replace(/\}/g, '')
      .replace(/\s*([\/:=])\s*/g, '$1')
      .replace(/\s*-\s*/g, '-')
      .replace(/\s+/g, ' ').trim();
  }
  function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function altCocok(teksNorm, altNorm) {
    if (!altNorm) return false;
    return new RegExp('(^|[^a-z0-9])' + escRe(altNorm) + '([^a-z0-9]|$)').test(teksNorm);
  }
  function usulanSkor(q, jawaban) {
    var kunci = String(q.kunci || '').trim();
    if (!kunci) return null;
    var grup = kunci.split(';').map(function (g) {
      return g.split('|').map(normTeks).filter(Boolean);
    }).filter(function (g) { return g.length; });
    if (!grup.length) return null;
    var teks = normTeks(jawaban);
    var terpakai = {}, cocok = 0, rincian = [];
    grup.forEach(function (alts) {
      var hit = '';
      for (var i = 0; i < alts.length; i++) {
        if (!terpakai[alts[i]] && altCocok(teks, alts[i])) { hit = alts[i]; break; }
      }
      if (hit) { terpakai[hit] = 1; cocok++; }
      rincian.push({ cocok: !!hit, kata: hit, alts: alts });
    });
    var bobot = Number(q.bobot) || 0;
    var skor = Math.round((cocok / grup.length * bobot) * 2) / 2;
    skor = Math.max(0, Math.min(bobot, skor));
    return { skor: skor, cocok: cocok, total: grup.length, rincian: rincian };
  }

  /* ---------- penilaian uraian ---------- */
  function nilaiUraian(x, rec) {
    var items = (D.soal || []).filter(function (q) { return q.tipe === 'uraian'; });
    if (!items.length) { toast('Paket ini tidak punya soal uraian.'); return; }
    var nama0 = '';
    try { nama0 = localStorage.getItem('g_nama_penilai') || ''; } catch (e) {}
    var h = '<h3 style="margin:0 0 4px">Nilai Uraian — ' + esc(x.nama) + '</h3>' +
      '<p class="small" style="margin:0 0 10px">' + esc(D.pengaturan.paket || PK) + ' · Kelas ' + esc(x.kelas) + ' · Nilai saat ini: <b>' + num(rec.nilai) + '</b>' + (rec.uraian_belum > 0 ? ' (sementara — ' + rec.uraian_belum + ' uraian belum dinilai)' : '') + '</p>';
    items.forEach(function (q) {
      var ans = String((rec.jawaban || {})[q.no] || '');
      var sk = (rec.skor || {})[q.no];
      var cur = sk == null ? '' : Math.round(sk * q.bobot * 100) / 100;
      var us = usulanSkor(q, ans);
      var awal = cur !== '' ? cur : (us ? us.skor : '');
      var usHtml = '';
      if (us) {
        var chips = us.rincian.map(function (r, gi) {
          if (r.cocok) return '<span class="tag ok">✓ ' + esc(r.kata) + '</span>';
          var sama = gi > 0 && us.rincian[gi - 1].alts.join('|') === r.alts.join('|');
          return '<span class="tag" style="background:#e5e7eb;color:#6b7280">✗ ' + esc(sama ? 'unsur lain sejenis' : r.alts.join(' / ')) + '</span>';
        }).join(' ');
        usHtml = '<div class="box" style="background:var(--bg);margin:0 0 8px"><p class="small" style="margin:0 0 4px"><b>Usulan sistem: ' + num(us.skor) + ' dari ' + q.bobot + '</b> (kata kunci cocok ' + us.cocok + ' dari ' + us.total + ') — usulan saja, <b>bukan nilai final</b>. Periksa jawaban siswa, lalu tetapkan skor sendiri.</p><p style="margin:0;line-height:2.1">' + chips + '</p></div>';
      }
      h += '<div class="box" style="margin:0 0 12px"><h3 style="margin:0 0 6px">Soal ' + q.no + ' <span class="small">(skor maks ' + q.bobot + ')</span></h3>' +
        '<p style="margin:0 0 8px">' + fmt(q.soal) + '</p>' +
        '<p class="small" style="margin:0 0 2px"><b>Jawaban siswa:</b></p><div class="box" style="background:var(--bg);margin:0 0 8px">' + (ans ? fmt(ans) : '<em>(kosong)</em>') + '</div>' +
        (q.pembahasan ? '<p class="small" style="margin:0 0 8px"><b>Pedoman:</b> ' + fmt(q.pembahasan) + '</p>' : '') +
        usHtml +
        '<label class="small">Skor (0–' + q.bobot + ') <input type="number" class="inp" style="width:110px;display:inline-block;padding:8px 10px" min="0" max="' + q.bobot + '" step="0.5" data-uskor="' + q.no + '" value="' + awal + '" placeholder="' + (sk == null ? 'belum dinilai' : '') + '"></label>' +
        (us ? ' <button type="button" class="btn sm line" data-pakai="' + q.no + '" data-nilai="' + us.skor + '" hidden>Pakai usulan (' + num(us.skor) + ')</button>' : '') + '</div>';
    });
    h += '<label class="small">Dinilai oleh <input class="inp" id="u-oleh" style="width:220px;display:inline-block;padding:8px 10px" value="' + esc(nama0) + '" placeholder="Nama guru"></label>' +
      '<div style="height:12px"></div><button class="btn" id="u-simpan">Simpan Skor Uraian</button> <button class="btn line" id="u-tutup">Tutup</button>';
    var d = modal(h);
    $$('[data-pakai]', d).forEach(function (b) {
      var inp = $('[data-uskor="' + b.dataset.pakai + '"]', d);
      if (!inp) return;
      var cek = function () { b.hidden = (inp.value !== '' && Number(inp.value) === Number(b.dataset.nilai)); };
      inp.addEventListener('input', cek); cek();
      b.onclick = function () { inp.value = b.dataset.nilai; cek(); };
    });
    $('#u-tutup', d).onclick = tutupModal;
    $('#u-simpan', d).onclick = function () {
      var skor = {}, ada = false, salah = '';
      $$('[data-uskor]', d).forEach(function (inp) {
        var no = inp.dataset.uskor, q = items.filter(function (z) { return String(z.no) === no; })[0];
        if (inp.value === '') return;
        var v = Number(inp.value);
        if (isNaN(v) || v < 0 || v > q.bobot) { salah = 'Skor soal ' + no + ' harus 0–' + q.bobot + '.'; return; }
        skor[no] = v; ada = true;
      });
      if (salah) { toast(salah); return; }
      if (!ada) { toast('Isi dulu skor uraian yang mau disimpan.'); return; }
      var oleh = $('#u-oleh', d).value.trim();
      try { if (oleh) localStorage.setItem('g_nama_penilai', oleh); } catch (e) {}
      var b = this; b.disabled = true; b.textContent = 'Menyimpan…';
      api('guru_uraian_simpan', { pk: PK, nisn: rec.nisn, oleh: oleh, skor: skor }).then(function (r) {
        if (!r.ok) throw new Error(r.error || 'Gagal menyimpan.');
        rec.nilai = r.nilai; rec.skor = r.skor_json; rec.uraian_belum = r.uraian_belum;
        x.nilai = r.nilai;
        linkCache = {};
        tutupModal();
        toast('Skor uraian tersimpan. Nilai akhir: ' + num(r.nilai));
        rRekap();
      }).catch(function (e) { b.disabled = false; b.textContent = 'Simpan Skor Uraian'; toast(e.message); });
    };
  }

  /* ---------- kirim ke WhatsApp orang tua ----------
     Alur: PDF dibuat di browser -> diunggah ke Google Drive guru (tautan "siapa saja yang punya tautan")
     -> WhatsApp dibuka ke nomor orang tua dengan pesan berisi tautan -> guru menekan Kirim. */
  function waNorm(v) {
    var s = String(v == null ? '' : v).split(/[\/,;]/)[0].replace(/\D/g, '');
    if (!s) return '';
    if (s.indexOf('62') !== 0) { if (s.charAt(0) === '0') s = '62' + s.slice(1); else if (s.charAt(0) === '8') s = '62' + s; }
    return /^62\d{8,13}$/.test(s) ? s : '';
  }
  function waTampil(w) { return w ? '0' + String(w).replace(/^62/, '') : ''; }
  function waSel(x) {
    var k = PK + '|' + x.nisn, t = TERKIRIM[k], d = t ? new Date(t) : null;
    var tag = d ? ' <span class="tag ok" title="WhatsApp sudah dibuka untuk siswa ini (' + pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ')">✓ dibuka</span>' : '';
    return (x.wa ? '<span style="white-space:nowrap">' + esc(waTampil(x.wa)) + '</span> <button class="btn sm line" data-waedit="' + esc(x.nisn) + '" title="Ubah nomor">✎</button>' : '<button class="btn sm line" data-waedit="' + esc(x.nisn) + '">+ Nomor</button>') + tag;
  }
  function toolbarWA(rows) {
    var ada = rows.filter(function (x) { return x.wa; }).length;
    return '<div class="row noprint"><b style="font-size:14px">Kirim ke orang tua (WhatsApp):</b><select id="f-wa"><option value="keduanya"' + (modeWA === 'keduanya' ? ' selected' : '') + '>PDF jawaban + Peta Belajar</option><option value="peta"' + (modeWA === 'peta' ? ' selected' : '') + '>Hanya Peta Belajar</option><option value="hasil"' + (modeWA === 'hasil' ? ' selected' : '') + '>Hanya PDF jawaban</option></select>' +
      '<button class="btn sm" id="b-wamassal">Kirim massal…</button><button class="btn sm" style="background:var(--ok);border-color:var(--ok);color:#fff" id="b-wagab">Kirim semua mapel…</button><button class="btn sm line" id="b-watpl">Unduh template nomor WA</button><button class="btn sm line" id="b-waup">Unggah nomor WA</button><input type="file" id="i-waup" accept=".xlsx,.csv" hidden></div>' +
      '<p class="small noprint" style="margin-top:-4px">Nomor WA terisi: <b>' + ada + '</b> dari ' + rows.length + ' siswa. Klik <b>Kirim WA</b> pada baris siswa: file dibuat, disimpan ke Google Drive, lalu WhatsApp terbuka ke nomor orang tua dengan pesan berisi tautan. Tinggal tekan Kirim di WhatsApp. <b>Kirim semua mapel</b> = satu pesan berisi hasil semua mapel sekaligus.</p>';
  }
  function pilihJenis() { return modeWA === 'keduanya' ? ['hasil', 'peta'] : [modeWA]; }
  function kunciLink(rec, j, pk) { return (pk || PK) + '|' + rec.nisn + '|' + j + '|' + (j === 'hasil' ? modePDF : ''); }
  function linkSiap(rec, pk) {
    var out = {}, ok = true;
    pilihJenis().forEach(function (j) { var u = linkCache[kunciLink(rec, j, pk)]; if (u) out[j] = u; else ok = false; });
    return ok ? out : null;
  }
  function siapkanLink(rec, jenis, Dx) {
    Dx = Dx || D;
    var key = kunciLink(rec, jenis, Dx.pk);
    if (linkCache[key]) return Promise.resolve(linkCache[key]);
    var buat = jenis === 'peta' ? window.UjianPDF.petaPDF(Dx, [rec], { kembalikan: true }) : window.UjianPDF.hasilPDF(Dx, [rec], { mode: modePDF, gambarDir: C.GAMBAR_DIR, kembalikan: true });
    return Promise.resolve(buat).then(function (f) { return api('guru_unggah', { pk: Dx.pk, nisn: rec.nisn, jenis: jenis, base64: f.base64 }); })
      .then(function (r) { if (!r.ok) throw new Error(r.error || 'Gagal mengunggah file.'); linkCache[key] = r.url; return r.url; });
  }
  function siapkanSemuaLink(rec, Dx) {
    Dx = Dx || D;
    return pilihJenis().reduce(function (p, j) { return p.then(function () { return siapkanLink(rec, j, Dx); }); }, Promise.resolve()).then(function () { return linkSiap(rec, Dx.pk); });
  }
  function pesanWA(x, rec, links) {
    var P = D.pengaturan, nilai = rec && rec.nilai != null ? rec.nilai : x.nilai;
    var v = { nama: x.nama, kelas: x.kelas, nilai: num(nilai), ket: nilai >= P.kkm ? 'Tuntas' : 'Belum tuntas, KKM ' + P.kkm, judul: P.judul, paket: P.paket || P.pk, link_hasil: links.hasil || '', link_peta: links.peta || '' };
    var tpl = String(P.pesan_wa || '').replace(/\\n/g, '\n');
    if (!tpl) {
      var L = ["Assalamu'alaikum Bapak/Ibu, wali murid dari *{nama}* (kelas {kelas}).", '', 'Berikut hasil {judul}', '{paket}', 'Nilai: *{nilai}* ({ket})'];
      if (links.hasil) L.push('', '📄 PDF jawaban & pembahasan:', '{link_hasil}');
      if (links.peta) L.push('', '🧭 Peta Belajar (materi yang sudah kuat dan yang perlu diperkuat):', '{link_peta}');
      if (rec && rec.uraian_belum > 0) L.push('', 'Catatan: nilai di atas masih sementara karena soal uraian belum dinilai guru.');
      L.push('', 'Mohon Ananda didampingi belajar di rumah. Terima kasih.');
      tpl = L.join('\n');
    }
    return tpl.replace(/\{(\w+)\}/g, function (m, k) { return v[k] != null ? v[k] : m; }).replace(/\n{3,}/g, '\n\n').trim();
  }
  function urlWA(wa, pesan) { return 'https://wa.me/' + wa + '?text=' + encodeURIComponent(pesan); }
  function tandai(x, pk) {
    var p = pk || PK, w = Date.now();
    TERKIRIM[p + '|' + x.nisn] = w;
    try { localStorage.setItem('g_wa_kirim', JSON.stringify(TERKIRIM)); } catch (e) {}
    api('guru_wa_tandai', { items: [{ nisn: x.nisn, pk: p, waktu: w }] }).catch(function () {});
  }

  function setWA(x, w) { // perbarui salinan lokal
    x.wa = w;
    (D.siswa || []).forEach(function (z) { if (z.nisn === x.nisn) z.wa = w; });
    ((D.riwayat && D.riwayat.siswa) || []).forEach(function (z) { if (z.nisn === x.nisn) z.wa = w; });
  }
  function ubahWA(x) { // tanya nomor (sinkron) lalu simpan ke sheet
    var v = prompt('Nomor WhatsApp orang tua/wali dari ' + x.nama + '\n(contoh 081234567890; kosongkan untuk menghapus):', waTampil(x.wa));
    if (v === null) return Promise.resolve('');
    if (String(v).trim() === '') {
      setWA(x, ''); return api('guru_wa_simpan', { data: [{ nisn: x.nisn, wa: '', hapus: true }] }).then(function () { toast('Nomor dihapus'); return ''; }).catch(function (e) { toast(e.message); return ''; });
    }
    var w = waNorm(v); if (!w) { toast('Nomor tidak valid. Contoh: 081234567890'); return Promise.resolve(''); }
    setWA(x, w);
    return api('guru_wa_simpan', { data: [{ nisn: x.nisn, wa: w }] }).then(function (r) { toast(r.ok ? 'Nomor tersimpan' : r.error); return w; }).catch(function (e) { toast(e.message); return w; });
  }
  function tanyaWA(x) { // sinkron (agar jendela WA tidak diblokir browser)
    var v = prompt('Nomor WhatsApp orang tua/wali dari ' + x.nama + ' belum ada.\nIsi nomornya (contoh 081234567890):', '');
    if (v === null) return '';
    var w = waNorm(v); if (!w) { toast('Nomor tidak valid. Contoh: 081234567890'); return ''; }
    setWA(x, w); api('guru_wa_simpan', { data: [{ nisn: x.nisn, wa: w }] }).catch(function () {});
    return w;
  }

  function modal(html) {
    tutupModal();
    var d = document.createElement('div'); d.className = 'modal-bg'; d.id = 'g-modal';
    d.innerHTML = '<div class="modal">' + html + '</div>';
    d.onclick = function (e) { if (e.target === d) tutupModal(); };
    document.body.appendChild(d); return d;
  }
  function tutupModal() { var m = $('#g-modal'); if (m) m.remove(); }
  function dialogBuka(url, x) {
    var d = modal('<h3 style="margin:0 0 8px">Pesan untuk orang tua ' + esc(x.nama) + ' sudah siap</h3><p class="small">Browser menahan jendela baru. Tekan tombol di bawah untuk membuka WhatsApp.</p><p><a class="btn" href="' + esc(url) + '" target="_blank" rel="noopener" id="m-buka">Buka WhatsApp</a> <button class="btn line" id="m-tutup">Tutup</button></p>');
    $('#m-tutup', d).onclick = tutupModal; $('#m-buka', d).onclick = function () { setTimeout(tutupModal, 300); };
  }

  /** Satu siswa: siapkan file -> buka WhatsApp. Dipanggil langsung dari klik tombol. */
  function kirimWA(x, rec, btn, selesai) {
    if (!rec) { toast('Siswa ini belum selesai mengerjakan.'); return; }
    var wa = x.wa;
    if (!wa) { wa = tanyaWA(x); if (!wa) return; }
    var cache = linkSiap(rec);
    if (cache) { // file sudah pernah disiapkan: buka langsung
      window.open(urlWA(wa, pesanWA(x, rec, cache)), '_blank'); tandai(x); if (selesai) selesai(); return;
    }
    var jendela = window.open('', '_blank');
    if (jendela) { try { jendela.document.write('<p style="font:16px sans-serif;padding:20px">Menyiapkan file untuk ' + esc(x.nama) + '…</p>'); } catch (e) {} }
    var t0 = btn ? btn.textContent : ''; if (btn) { btn.disabled = true; btn.textContent = 'Menyiapkan…'; }
    siapkanSemuaLink(rec).then(function (links) {
      var url = urlWA(wa, pesanWA(x, rec, links)); tandai(x);
      if (jendela && !jendela.closed) jendela.location.href = url; else dialogBuka(url, x);
    }).catch(function (e) {
      if (jendela) try { jendela.close(); } catch (z) {}
      toast(e && e.message ? e.message : 'Gagal menyiapkan file.');
    }).then(function () { if (btn) { btn.disabled = false; btn.textContent = t0; } if (selesai) selesai(); });
  }

  /** Kirim massal: (1) siapkan semua file sekali jalan, (2) tekan Kirim per siswa (WhatsApp langsung terbuka). */
  function massal(arr) {
    var daftar = arr.filter(function (o) { return o.r; });
    if (!daftar.length) { toast('Belum ada siswa yang selesai mengerjakan.'); return; }
    var ket = { keduanya: 'PDF jawaban + Peta Belajar', peta: 'Peta Belajar', hasil: 'PDF jawaban' }[modeWA];
    var d = modal('<h3 style="margin:0 0 4px">Kirim ke orang tua (WhatsApp)</h3><p class="small" style="margin:0 0 10px">Isi pesan: <b>' + ket + '</b>' + (filterKelas ? ' · kelas ' + esc(filterKelas) : '') + '. Langkah 1: <b>Siapkan semua file</b> (dibuat dan disimpan ke Google Drive). Langkah 2: tekan <b>Kirim</b> pada tiap siswa; WhatsApp terbuka dengan pesan siap kirim.</p>' +
      '<div class="row"><button class="btn" id="m-siap">Siapkan semua file</button><span class="small" id="m-prog"></span><span style="flex:1"></span><button class="btn line" id="m-x">Tutup</button></div>' +
      '<div class="tw" style="max-height:52vh;overflow:auto"><table class="t"><tr><th>No</th><th>Nama</th><th>Kelas</th><th>WA ortu</th><th>Status</th><th></th></tr><tbody id="m-body"></tbody></table></div>');
    function status(o) { var k = PK + '|' + o.x.nisn; if (!o.x.wa) return '<span class="tag b">Belum ada nomor</span>'; if (TERKIRIM[k]) return '<span class="tag ok">✓ sudah dibuka</span>'; if (linkSiap(o.r)) return '<span class="tag ok">File siap</span>'; return '<span class="tag">Belum disiapkan</span>'; }
    function gambar() {
      $('#m-body', d).innerHTML = daftar.map(function (o, i) {
        return '<tr><td>' + (i + 1) + '</td><td>' + esc(o.x.nama) + '</td><td>' + esc(o.x.kelas) + '</td><td>' + (o.x.wa ? esc(waTampil(o.x.wa)) : '<button class="btn sm line" data-mw="' + esc(o.x.nisn) + '">+ Nomor</button>') + '</td><td id="m-st-' + esc(o.x.nisn) + '">' + status(o) + '</td><td>' + (o.x.wa ? '<button class="btn sm" style="background:var(--ok);border-color:var(--ok);color:#fff" data-mk="' + esc(o.x.nisn) + '">Kirim</button>' : '') + '</td></tr>';
      }).join('');
      $$('[data-mk]', d).forEach(function (b) {
        b.onclick = function () {
          var o = daftar.filter(function (z) { return z.x.nisn === b.dataset.mk; })[0];
          kirimWA(o.x, o.r, b, function () { var c = $('#m-st-' + o.x.nisn); if (c) c.innerHTML = status(o); });
        };
      });
      $$('[data-mw]', d).forEach(function (b) {
        b.onclick = function () { var o = daftar.filter(function (z) { return z.x.nisn === b.dataset.mw; })[0]; ubahWA(o.x).then(function () { if ($('#g-modal')) gambar(); }); };
      });
    }
    function st(nisn, html) { var c = $('#m-st-' + nisn); if (c) c.innerHTML = html; }
    gambar();
    $('#m-x', d).onclick = function () { tutupModal(); if (tab === 'rekap') rRekap(); };
    $('#m-siap', d).onclick = function () {
      var btn = this, antri = daftar.filter(function (o) { return o.x.wa && !linkSiap(o.r); }), i = 0, gagal = 0;
      if (!antri.length) { toast('Semua file sudah siap.'); return; }
      btn.disabled = true;
      (function lanjut() {
        if (!$('#g-modal')) return;
        if (i >= antri.length) { btn.disabled = false; $('#m-prog').textContent = gagal ? 'Selesai, ' + gagal + ' gagal. Tekan lagi untuk mengulang yang gagal.' : 'Semua file siap. Tekan Kirim pada tiap siswa.'; return; }
        var o = antri[i++]; $('#m-prog').textContent = 'Menyiapkan ' + i + ' dari ' + antri.length + '…'; st(o.x.nisn, '<span class="tag w">Menyiapkan…</span>');
        siapkanSemuaLink(o.r).then(function () { st(o.x.nisn, status(o)); lanjut(); }).catch(function (e) {
          gagal++; st(o.x.nisn, '<span class="tag b" title="' + esc(e && e.message) + '">Gagal</span>');
          if (e && /Drive|PIN|server/i.test(e.message || '')) { btn.disabled = false; $('#m-prog').textContent = e.message; return; }
          lanjut();
        });
      })();
    };
  }
  /* ---------- kirim gabungan: semua mapel dalam SATU pesan WhatsApp ---------- */
  var DPK = {}, gabPks = null;
  function ambilD(pk) { // data lengkap paket lain (soal, hasil, analisis), disimpan sementara
    if (pk === PK) return Promise.resolve(D);
    if (DPK[pk]) return Promise.resolve(DPK[pk]);
    return api('guru', { pk: pk }).then(function (r) { if (!r.ok) throw new Error(r.error || 'Gagal memuat paket ' + pk); DPK[pk] = r; gabungTerkirimServer(r, false); return r; });
  }
  function recDi(Dx, nisn) { return (Dx.hasil || []).filter(function (h) { return h.nisn === nisn; })[0]; }
  function pksDefault() { // satu paket per mapel: yang paling banyak sudah selesai
    var per = {};
    (D.paket_list || []).forEach(function (p) {
      if (p.status === 'draf' || p.status === 'arsip' || !p.n_selesai) return;
      var c = per[p.mapel]; if (!c || p.n_selesai >= c.n_selesai) per[p.mapel] = p;
    });
    return Object.keys(per).map(function (m) { return per[m].pk; });
  }
  function pakGab() {
    var ids = gabPks || pksDefault();
    return (D.paket_list || []).filter(function (p) { return ids.indexOf(p.pk) >= 0; }).map(function (p) { return p.pk; });
  }
  function adaHasil(nisn) {
    var s = ((D.riwayat && D.riwayat.siswa) || []).filter(function (z) { return z.nisn === nisn; })[0];
    return !!s && Object.keys(s.nilai || {}).some(function (k) { return s.nilai[k] != null; });
  }
  function gabSiap(x, pks) { // sinkron; null bila ada file yang belum disiapkan
    var items = [];
    for (var i = 0; i < pks.length; i++) {
      var pk = pks[i], Dx = pk === PK ? D : DPK[pk]; if (!Dx) return null;
      var rec = recDi(Dx, x.nisn); if (!rec) continue;
      var links = linkSiap(rec, pk); if (!links) return null;
      items.push({ pk: pk, Dx: Dx, rec: rec, links: links });
    }
    return items;
  }
  function siapkanGab(x, pks) {
    var items = [];
    return pks.reduce(function (p, pk) {
      return p.then(function () { return ambilD(pk); }).then(function (Dx) {
        var rec = recDi(Dx, x.nisn); if (!rec) return;
        return siapkanSemuaLink(rec, Dx).then(function (links) { items.push({ pk: pk, Dx: Dx, rec: rec, links: links }); });
      });
    }, Promise.resolve()).then(function () { return items; });
  }
  function pesanGab(x, items) {
    var L = ["Assalamu'alaikum Bapak/Ibu, wali murid dari *" + x.nama + "* (kelas " + x.kelas + ").", '', 'Berikut hasil ' + D.pengaturan.judul + ':'];
    items.forEach(function (it) {
      var P = it.Dx.pengaturan, n = it.rec.nilai;
      L.push('', '*' + (P.mapel || it.pk) + '*' + (P.paket ? ' - ' + P.paket : ''), 'Nilai: *' + num(n) + '* (' + (n >= P.kkm ? 'Tuntas' : 'Belum tuntas, KKM ' + P.kkm) + ')');
      if (it.links.hasil) L.push('📄 PDF jawaban & pembahasan:', it.links.hasil);
      if (it.links.peta) L.push('🧭 Peta Belajar:', it.links.peta);
    });
    L.push('', 'Mohon Ananda didampingi belajar di rumah. Terima kasih.');
    return L.join('\n');
  }
  function tandaiGab(x, items) {
    var w = Date.now(), kirim = [];
    items.forEach(function (it) { TERKIRIM[it.pk + '|' + x.nisn] = w; kirim.push({ nisn: x.nisn, pk: it.pk, waktu: w }); });
    try { localStorage.setItem('g_wa_kirim', JSON.stringify(TERKIRIM)); } catch (e) {}
    if (kirim.length) api('guru_wa_tandai', { items: kirim }).catch(function () {});
  }

  /** Satu siswa: semua mapel terpilih -> satu pesan WhatsApp. */
  function kirimGab(x, pks, btn, selesai) {
    if (!pks.length) { toast('Belum ada paket yang dipilih.'); return; }
    var wa = x.wa;
    if (!wa) { wa = tanyaWA(x); if (!wa) return; }
    var cache = gabSiap(x, pks);
    if (cache) {
      if (!cache.length) { toast('Siswa ini belum menyelesaikan paket yang dipilih.'); return; }
      window.open(urlWA(wa, pesanGab(x, cache)), '_blank'); tandaiGab(x, cache); if (selesai) selesai(); return;
    }
    var jendela = window.open('', '_blank');
    if (jendela) { try { jendela.document.write('<p style="font:16px sans-serif;padding:20px">Menyiapkan file semua mapel untuk ' + esc(x.nama) + '… (bisa 1-2 menit)</p>'); } catch (e) {} }
    var t0 = btn ? btn.textContent : ''; if (btn) { btn.disabled = true; btn.textContent = 'Menyiapkan…'; }
    siapkanGab(x, pks).then(function (items) {
      if (!items.length) throw new Error('Siswa ini belum menyelesaikan paket yang dipilih.');
      var url = urlWA(wa, pesanGab(x, items)); tandaiGab(x, items);
      if (jendela && !jendela.closed) jendela.location.href = url; else dialogBuka(url, x);
    }).catch(function (e) {
      if (jendela) try { jendela.close(); } catch (z) {}
      toast(e && e.message ? e.message : 'Gagal menyiapkan file.');
    }).then(function () { if (btn) { btn.disabled = false; btn.textContent = t0; } if (selesai) selesai(); });
  }

  /** Kirim semua mapel sekaligus untuk banyak siswa (1 pesan per orang tua). */
  function massalGab() {
    var paket = (D.paket_list || []).filter(function (p) { return p.status !== 'draf' && p.status !== 'arsip'; });
    if (!paket.length) { toast('Belum ada paket yang bisa dikirim.'); return; }
    var aktif = pakGab();
    var cb = paket.map(function (p) { return '<label style="display:inline-block;margin:0 14px 6px 0;font-size:14px"><input type="checkbox" data-gp="' + esc(p.pk) + '"' + (aktif.indexOf(p.pk) >= 0 ? ' checked' : '') + '> <b>' + esc(p.mapel || p.pk) + '</b> <span class="small">' + esc(p.pk) + ' · ' + p.n_selesai + ' selesai</span></label>'; }).join('');
    var d = modal('<h3 style="margin:0 0 4px">Kirim semua mapel ke orang tua (1 pesan)</h3><p class="small" style="margin:0 0 8px">Tiap orang tua menerima <b>satu pesan WhatsApp</b> berisi hasil semua mapel yang dicentang di bawah' + (filterKelas ? ' (kelas ' + esc(filterKelas) + ')' : '') + '. Langkah 1: <b>Siapkan semua file</b> (bisa beberapa menit; jangan tutup jendela ini). Langkah 2: tekan <b>Kirim</b> pada tiap siswa.</p>' +
      '<div style="margin-bottom:6px">' + cb + '</div>' +
      '<div class="row"><button class="btn" id="m-siap">Siapkan semua file</button><span class="small" id="m-prog"></span><span style="flex:1"></span><button class="btn line" id="m-x">Tutup</button></div>' +
      '<div class="tw" style="max-height:48vh;overflow:auto"><table class="t"><tr><th>No</th><th>Nama</th><th>Kelas</th><th>WA ortu</th><th>Mapel selesai</th><th>Status</th><th></th></tr><tbody id="m-body"></tbody></table></div>');
    function pksNow() { gabPks = $$('[data-gp]', d).filter(function (c) { return c.checked; }).map(function (c) { return c.dataset.gp; }); return pakGab(); }
    function daftarG() {
      var pks = pakGab();
      return ((D.riwayat && D.riwayat.siswa) || []).filter(function (x) { return (!filterKelas || x.kelas === filterKelas) && pks.some(function (pk) { return x.nilai[pk] != null; }); })
        .sort(function (a, b) { return (a.kelas + a.nama) < (b.kelas + b.nama) ? -1 : 1; });
    }
    function status(x) {
      var pks = pakGab(), ada = pks.filter(function (pk) { return x.nilai[pk] != null; });
      if (!x.wa) return '<span class="tag b">Belum ada nomor</span>';
      if (ada.length && ada.every(function (pk) { return TERKIRIM[pk + '|' + x.nisn]; })) return '<span class="tag ok">✓ sudah dibuka</span>';
      var it = gabSiap(x, pks); if (it && it.length) return '<span class="tag ok">File siap</span>';
      return '<span class="tag">Belum disiapkan</span>';
    }
    function gambar() {
      var L = daftarG(), pks = pakGab();
      $('#m-body', d).innerHTML = L.length ? L.map(function (x, i) {
        var n = pks.filter(function (pk) { return x.nilai[pk] != null; }).length;
        return '<tr><td>' + (i + 1) + '</td><td>' + esc(x.nama) + '</td><td>' + esc(x.kelas) + '</td><td>' + (x.wa ? esc(waTampil(x.wa)) : '<button class="btn sm line" data-mw="' + esc(x.nisn) + '">+ Nomor</button>') + '</td><td>' + n + ' dari ' + pks.length + '</td><td id="m-st-' + esc(x.nisn) + '">' + status(x) + '</td><td>' + (x.wa ? '<button class="btn sm" style="background:var(--ok);border-color:var(--ok);color:#fff" data-mk="' + esc(x.nisn) + '">Kirim</button>' : '') + '</td></tr>';
      }).join('') : '<tr><td colspan="7" class="small">Belum ada siswa yang menyelesaikan paket terpilih.</td></tr>';
      $$('[data-mk]', d).forEach(function (b) {
        b.onclick = function () {
          var x = L.filter(function (z) { return z.nisn === b.dataset.mk; })[0];
          kirimGab(x, pakGab(), b, function () { var c = $('#m-st-' + x.nisn); if (c) c.innerHTML = status(x); });
        };
      });
      $$('[data-mw]', d).forEach(function (b) {
        b.onclick = function () { var x = L.filter(function (z) { return z.nisn === b.dataset.mw; })[0]; ubahWA(x).then(function () { if ($('#g-modal')) gambar(); }); };
      });
    }
    function st(nisn, html) { var c = $('#m-st-' + nisn); if (c) c.innerHTML = html; }
    $$('[data-gp]', d).forEach(function (c) { c.onchange = function () { pksNow(); gambar(); }; });
    gambar();
    $('#m-x', d).onclick = function () { tutupModal(); muat().catch(function () {}); };
    $('#m-siap', d).onclick = function () {
      var btn = this, pks = pksNow(), antri = daftarG().filter(function (x) { return x.wa && !gabSiap(x, pks); }), i = 0, gagal = 0;
      if (!pks.length) { toast('Centang minimal satu mapel.'); return; }
      if (!antri.length) { toast('Semua file sudah siap.'); return; }
      btn.disabled = true;
      (function lanjut() {
        if (!$('#g-modal')) return;
        if (i >= antri.length) { btn.disabled = false; $('#m-prog').textContent = gagal ? 'Selesai, ' + gagal + ' gagal. Tekan lagi untuk mengulang yang gagal.' : 'Semua file siap. Tekan Kirim pada tiap siswa.'; return; }
        var x = antri[i++]; $('#m-prog').textContent = 'Menyiapkan ' + i + ' dari ' + antri.length + ' siswa…'; st(x.nisn, '<span class="tag w">Menyiapkan…</span>');
        siapkanGab(x, pks).then(function () { st(x.nisn, status(x)); lanjut(); }).catch(function (e) {
          gagal++; st(x.nisn, '<span class="tag b" title="' + esc(e && e.message) + '">Gagal</span>');
          if (e && /Drive|PIN|server/i.test(e.message || '')) { btn.disabled = false; $('#m-prog').textContent = e.message; return; }
          lanjut();
        });
      })();
    };
  }
  function unduhCSV(arr) {
    var head = ['No', 'Nama', 'Kelas', 'NISN', 'Status', 'Nilai', 'Durasi_menit', 'Keluar_layar', 'Kode'].concat(D.soal.map(function (q) { return 'S' + q.no; }));
    var L = [head];
    arr.forEach(function (o, i) { var x = o.x, r = o.r; L.push([i + 1, x.nama, x.kelas, "'" + x.nisn, x.status, x.nilai == null ? '' : x.nilai, r ? r.durasi_menit : '', r ? r.keluar : '', r ? r.kode : ''].concat(D.soal.map(function (q) { return r ? (r.skor[q.no] != null ? r.skor[q.no] : 0) : ''; }))); });
    var csv = '﻿' + L.map(function (r) { return r.map(function (v) { v = String(v); return /[",;\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }).join('\r\n');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    var d = new Date(); a.download = 'rekap-' + PK.toLowerCase() + '-' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '.csv'; document.body.appendChild(a); a.click(); a.remove();
  }

  /* ---------- analisis butir ---------- */
  function rAnalisis() {
    var A = D.analisis, kkm = D.pengaturan.kkm, h = '';
    if (!A.n) { $('#t-analisis').innerHTML = '<div class="msg info">Belum ada siswa yang menyelesaikan ujian. Analisis muncul setelah ada hasil masuk.</div>'; return; }
    h += '<div class="cards"><div class="stat"><b>' + A.n + '</b><span>Peserta dianalisis</span></div><div class="stat"><b>' + num(A.rata) + '</b><span>Rata-rata</span></div><div class="stat"><b>' + num(A.simpangan) + '</b><span>Simpangan baku</span></div><div class="stat"><b>' + A.tuntas + ' (' + Math.round(A.tuntas / A.n * 100) + '%)</b><span>Tuntas ≥ ' + kkm + '</span></div><div class="stat"><b>' + (A.alpha == null ? '-' : String(A.alpha).replace('.', ',')) + '</b><span>Reliabilitas (α)</span></div></div>';
    h += '<div class="row noprint"><button class="btn sm" id="b-apdf">Unduh PDF analisis butir</button><button class="btn sm" id="b-xlsx">Unduh Excel (benar-salah tiap nomor)</button><button class="btn sm line" id="b-aprint">Cetak</button></div>';
    var rn = window.UjianExcel.rekapNomor(D), nm = function (k) { var a = rn.filter(function (r) { return r.kat === k; }).sort(function (a, b) { return a.pct - b.pct; }).map(function (r) { return r.no + ' (' + Math.round(r.pct) + '%)'; }); return a.length ? a.join(', ') : '-'; };
    h += '<div class="msg info" style="line-height:1.7"><b>Benar penuh per nomor (dari ' + A.n + ' siswa)</b><br><span style="color:#b91c1c"><b>Rendah, perlu didalami (&lt; 50%):</b> ' + nm('Rendah') + '</span><br><b>Sedang (50-74%):</b> ' + nm('Sedang') + '<br><span style="color:#166534"><b>Sudah baik (&ge; 75%):</b> ' + nm('Baik') + '</span><br><span class="small">Excel berisi matriks siswa x nomor (benar = 1, salah = 0), jumlah benar/salah tiap nomor, nama siswa yang benar dan yang salah, urutan nomor terendah, dan rekap per materi.</span></div>';
    if (A.n < 6) h += '<div class="msg info">Peserta masih sedikit (< 6): daya pembeda belum dihitung.</div>';
    h += '<div class="tw"><table class="t"><tr><th>No</th><th>Materi</th><th>Kunci</th><th>Tingkat kesukaran</th><th>Daya pembeda</th><th>Sebaran jawaban</th><th>Rekomendasi</th></tr>';
    A.butir.forEach(function (b) {
      var cp = b.kategori === 'Mudah' ? 'ok' : b.kategori === 'Sedang' ? '' : 'b';
      var cd = b.dp == null ? '' : (b.dp >= 0.3 ? 'ok' : b.dp >= 0.2 ? 'w' : 'b');
      var dist = b.dist.map(function (x) { return b.tipe === 'bs' ? '<span class="' + (x.kunci === 'B' ? '' : '') + '">P' + x.label + ': B<b class="' + (x.kunci === 'B' ? 'kk' : '') + '">' + x.n + '</b>/S<b class="' + (x.kunci === 'S' ? 'kk' : '') + '">' + x.n2 + '</b></span>' : '<span class="' + (x.kunci ? 'kk' : '') + '">' + (b.tipe === 'pg' ? x.label : 'P' + x.label) + '=' + x.n + (x.kunci ? '✓' : '') + '</span>'; }).join('') + (b.kosong ? '<span>kosong=' + b.kosong + '</span>' : '');
      h += '<tr data-no="' + b.no + '" style="cursor:pointer"><td><b>' + b.no + '</b></td><td>' + esc(b.materi) + '</td><td>' + esc(b.kunci) + '</td><td><div class="pbar"><i style="width:' + Math.round(b.p * 100) + '%"></i></div>' + Math.round(b.p * 100) + '% <span class="tag ' + cp + '">' + b.kategori + '</span></td><td>' + (b.dp == null ? '-' : String(b.dp).replace('.', ',') + ' <span class="tag ' + cd + '">' + b.kategori_dp + '</span>') + '</td><td class="dist">' + dist + '</td><td>' + esc(b.rekomendasi) + '</td></tr>';
    });
    h += '</table></div><p class="small">Ketuk satu baris untuk melihat soal, kunci, dan pembahasan. Tingkat kesukaran: &lt;30% sukar, 30–70% sedang, &gt;70% mudah. Daya pembeda dihitung dari kelompok atas/bawah 27%. ✓ = kunci. Pada soal Benar/Salah: B = jumlah yang menjawab Benar, S = Salah (tebal hijau = kunci).</p>';
    h += '<h2 class="g">Ketercapaian per materi (terendah dahulu)</h2><div class="tw"><table class="t"><tr><th>Materi</th><th>Soal</th><th>Ketercapaian</th></tr>' + A.materi.map(function (m) { return '<tr><td>' + esc(m.materi) + '</td><td>' + m.nomor.join(', ') + '</td><td style="min-width:160px"><div class="pbar"><i style="width:' + Math.round(m.p * 100) + '%"></i></div>' + Math.round(m.p * 100) + '%</td></tr>'; }).join('') + '</table></div>';
    $('#t-analisis').innerHTML = h;
    $$('tr[data-no]', $('#t-analisis')).forEach(function (tr) { tr.onclick = function () { detail(tr); }; });
    $('#b-apdf').onclick = function () { jalankan(this, function () { return window.UjianPDF.analisisPDF(D, {}); }); };
    $('#b-xlsx').onclick = function () { jalankan(this, function () { return window.UjianExcel.unduh(D, {}); }, 'Excel'); };
    $('#b-aprint').onclick = function () { window.print(); };
  }
  function unduhAnalisisCSV() {
    var A = D.analisis, L = [['No', 'Tipe', 'Materi', 'Kunci', 'Tingkat_kesukaran_p', 'Kategori_kesukaran', 'Daya_pembeda', 'Kategori_daya_pembeda', 'Sebaran_jawaban', 'Jawaban_kosong', 'Rekomendasi']];
    A.butir.forEach(function (b) {
      var sb = b.dist.map(function (x) { return b.tipe === 'bs' ? 'P' + x.label + ' B' + x.n + (x.kunci === 'B' ? '*' : '') + '/S' + x.n2 + (x.kunci === 'S' ? '*' : '') : (b.tipe === 'pg' ? x.label : 'P' + x.label) + '=' + x.n + (x.kunci ? '*' : ''); }).join('  ');
      L.push([b.no, b.tipe, b.materi, b.kunci, b.p, b.kategori, b.dp == null ? '' : b.dp, b.kategori_dp || '', sb, b.kosong || 0, b.rekomendasi]);
    });
    L.push([], ['Ringkasan paket ' + PK], ['Peserta', A.n], ['Rata-rata', A.rata], ['Simpangan baku', A.simpangan], ['Tertinggi', A.tertinggi], ['Terendah', A.terendah], ['Tuntas (KKM ' + D.pengaturan.kkm + ')', A.tuntas], ['Reliabilitas (alpha)', A.alpha == null ? '' : A.alpha]);
    L.push([], ['Ketercapaian per materi'], ['Materi', 'Nomor soal', 'Ketercapaian']);
    A.materi.forEach(function (m) { L.push([m.materi, m.nomor.join(' '), m.p]); });
    simpanCSV(L, 'analisis-butir-' + PK.toLowerCase() + '-' + tglStr() + '.csv');
  }
  function detail(tr) {
    var nx = tr.nextSibling; if (nx && nx.className === 'dt') { nx.remove(); return; }
    var no = +tr.dataset.no, q = D.soal.filter(function (x) { return x.no === no; })[0], b = D.analisis.butir.filter(function (x) { return x.no === no; })[0];
    var imgs = (q.gambar || '').split(';').filter(Boolean).map(function (g) { return '<img src="' + C.GAMBAR_DIR + esc(g.trim()) + '" alt="">'; }).join('');
    var kk = q.kunci.toUpperCase();
    var ops = q.opsi.map(function (o, i) { var L = q.tipe === 'pg' ? 'ABCDE'.charAt(i) : String(i + 1); var ok = q.tipe === 'pg' ? kk === L : q.tipe === 'pgk' ? kk.split(/[,;\s]+/).indexOf(L) >= 0 : kk.split('-')[i] === 'B'; var lab = q.tipe === 'bs' ? kk.split('-')[i] === 'B' ? 'Benar' : 'Salah' : ''; return '<div>' + (ok && q.tipe !== 'bs' ? '<span class="k">✓ ' : '<span>') + L + '.</span> ' + fmt(o) + (lab ? ' <span class="tag ' + (lab === 'Benar' ? 'ok' : 'b') + '">' + lab + '</span>' : '') + '</div>'; }).join('');
    var r = document.createElement('tr'); r.className = 'dt';
    r.innerHTML = '<td colspan="7"><div style="font-size:15px;line-height:1.6">' + fmt(q.soal) + '</div>' + imgs + '<div style="margin:8px 0">' + ops + '</div><div class="msg info"><b>Kunci: ' + esc(q.kunci) + '.</b> ' + esc(q.pembahasan) + '</div></td>';
    tr.parentNode.insertBefore(r, tr.nextSibling);
  }

  /* ---------- pengaturan ---------- */
  function rAtur() {
    var h = '<div class="stat" style="margin-bottom:12px"><b>Paket ' + esc(PK) + '</b><span>Membuka, menutup, jadwal, dan mengubah paket ada di tab <b>Paket</b>.</span></div>';
    h += '<div class="stat" style="margin-bottom:12px"><b>Hitung ulang nilai paket ' + esc(PK) + '</b><span>Pakai bila kunci jawaban paket ini di sheet "Soal" diperbaiki setelah ada siswa yang selesai. Hanya paket ini yang dihitung ulang.</span><div style="height:10px"></div><button class="btn sm sec" id="a-hitung">Hitung ulang nilai paket ini</button></div>';
    h += '<div class="stat"><b>Soal, siswa, PIN, KKM umum</b><span>Diatur di Google Sheet: sheet <b>Soal</b> (kolom <code>paket</code> = kode paket), <b>Siswa</b>, <b>Pengaturan</b>. Gambar soal diunggah ke folder <code>gambar/</code> di GitHub. Lihat README.</span></div>';
    $('#t-atur').innerHTML = h;
    $('#a-hitung').onclick = function () { if (!confirm('Hitung ulang nilai semua siswa pada paket ' + PK + ' dengan kunci saat ini?')) return; linkCache = {}; DPK = {}; api('guru_hitung_ulang', { pk: PK }).then(function (r) { if (!r.ok) throw new Error(r.error); return muat().then(function () { toast(r.jumlah + ' hasil dihitung ulang'); }); }).catch(function (e) { toast(e.message); }); };
  }

  /* ---------- paket ---------- */
  var KEADAAN = { buka: 'DIBUKA', terjadwal: 'TERJADWAL', tutup: 'DITUTUP', draf: 'DRAF', arsip: 'ARSIP' };
  var MAPEL = [['MTK', 'Matematika'], ['BIN', 'Bahasa Indonesia'], ['IPAS', 'IPAS']];
  function tagKeadaan(k) { return '<span class="tag ' + (k === 'buka' ? 'ok' : k === 'terjadwal' ? 'w' : k === 'tutup' ? 'b' : '') + '">' + (KEADAAN[k] || k) + '</span>'; }
  function dtl(v) { return String(v || '').replace(' ', 'T'); }

  function rPaket() {
    var L = D.paket_list, h = '<div class="row"><button class="btn sm" id="p-baru">+ Paket baru</button><span class="small">Soal diisi di Google Sheet "Soal" (kolom <code>paket</code> = kode). Siswa langsung masuk ke paket yang dibuka untuk kelasnya.</span></div><div id="p-form"></div>';
    if (!L.length) h += '<div class="msg info">Belum ada paket. Ketuk "+ Paket baru".</div>';
    else {
      h += '<div class="tw"><table class="t"><tr><th>Kode</th><th>Paket</th><th>Status</th><th>Jadwal</th><th>Kelas</th><th class="n">Soal</th><th class="n">Selesai</th><th class="n">Rata²</th><th class="noprint"></th></tr>';
      L.forEach(function (p) {
        var jad = p.jadwal_buka || p.jadwal_tutup ? esc(p.jadwal_buka || '…') + '<br>s.d. ' + esc(p.jadwal_tutup || '…') + (p.kontrol === 'jadwal' ? '' : '<br><span class="small">(manual)</span>') : '<span class="small">—</span>';
        var warn = p.n_soal ? (p.masalah.length ? '<br><span class="tag b" title="' + esc(p.masalah.join(' ')) + '">' + p.masalah.length + ' masalah soal</span>' : '') : '<br><span class="tag w">belum ada soal</span>';
        h += '<tr' + (p.pk === PK ? ' style="background:var(--brand-l)"' : '') + '><td><b>' + esc(p.pk) + '</b></td><td>' + esc(p.mapel) + '<br><span class="small">' + esc(p.nama) + ' · ' + (Number(p.durasi_menit) >= 99999 ? 'tanpa batas waktu' : p.durasi_menit + ' mnt') + ' · soal ' + (p.acak_efektif === 'ya' ? 'acak' : 'urut') + '</span></td><td>' + tagKeadaan(p.keadaan) + (p.n_jalan ? '<br><span class="small">' + p.n_jalan + ' mengerjakan</span>' : '') + '</td><td class="small">' + jad + '</td><td>' + (esc(p.kelas) || 'Semua') + '</td><td class="n">' + p.n_soal + warn + '</td><td class="n">' + p.n_selesai + '/' + p.n_peserta + '</td><td class="n">' + (p.rata == null ? '' : num(p.rata)) + '</td><td class="noprint" style="white-space:nowrap">' +
          '<button class="btn sm line" data-lihat="' + esc(p.pk) + '">Lihat</button> ' +
          (p.keadaan === 'buka' ? '<button class="btn sm warn" data-cmd="tutup" data-pk="' + esc(p.pk) + '">Tutup</button> ' : '<button class="btn sm" data-cmd="buka" data-pk="' + esc(p.pk) + '">Buka sekarang</button> ') +
          ((p.jadwal_buka || p.jadwal_tutup) && !(p.status === 'aktif' && p.kontrol === 'jadwal') ? '<button class="btn sm sec" data-cmd="jadwal" data-pk="' + esc(p.pk) + '">Ikuti jadwal</button> ' : '') +
          '<button class="btn sm line" data-edit="' + esc(p.pk) + '">Ubah</button> ' +
          (p.status === 'arsip' ? '<button class="btn sm line" data-cmd="draf" data-pk="' + esc(p.pk) + '">Keluarkan dari arsip</button>' : '<button class="btn sm line" data-cmd="arsip" data-pk="' + esc(p.pk) + '">Arsipkan</button>') + '</td></tr>';
      });
      h += '</table></div><p class="small">Buka sekarang = terbuka sampai kamu tutup. Ikuti jadwal = otomatis terbuka dan tertutup sesuai jam yang diisi. Siswa yang sedang mengerjakan tetap bisa melanjutkan setelah paket ditutup. Draf dan arsip tidak tampil bagi siswa; nilainya tetap tersimpan.</p>';
    }
    var el = $('#t-paket'); el.innerHTML = h;
    $('#p-baru').onclick = function () { formPaket(null); };
    $$('[data-lihat]', el).forEach(function (b) { b.onclick = function () { PK = b.dataset.lihat; muat().then(function () { gantiTab('pantau'); }).catch(function (e) { toast(e.message); }); }; });
    $$('[data-edit]', el).forEach(function (b) { b.onclick = function () { formPaket(L.filter(function (p) { return p.pk === b.dataset.edit; })[0]); }; });
    $$('[data-cmd]', el).forEach(function (b) {
      b.onclick = function () {
        var c = b.dataset.cmd, pk = b.dataset.pk;
        if ((c === 'tutup' || c === 'arsip') && !confirm((c === 'tutup' ? 'Tutup paket ' : 'Arsipkan paket ') + pk + '? Siswa yang sedang mengerjakan tetap bisa melanjutkan.')) return;
        api('guru_paket_cmd', { pk: pk, perintah: c }).then(function (r) { if (!r.ok) throw new Error(r.error); return muat(); }).then(function () { toast('Paket ' + pk + ' diperbarui'); }).catch(function (e) { toast(e.message); });
      };
    });
  }

  function formPaket(p) {
    var baru = !p, sel = MAPEL.map(function (m) { return '<option value="' + m[0] + '|' + m[1] + '"' + (p && p.mapel === m[1] ? ' selected' : '') + '>' + m[1] + '</option>'; }).join('');
    var h = '<div class="stat" style="margin:10px 0 14px"><b>' + (baru ? 'Paket baru' : 'Ubah ' + esc(p.pk)) + '</b><div class="fg">' +
      (baru ? '<label>Mata pelajaran<select id="pf-mapel">' + sel + '</select></label><label>Nomor paket<input id="pf-no" type="number" min="1" value="1"></label><label>Kode paket<input id="pf-kode" maxlength="20"></label>'
            : '<label>Mata pelajaran<input id="pf-mapel-t" value="' + esc(p.mapel) + '"></label>') +
      '<label>Nama paket<input id="pf-nama" value="' + esc(p ? p.nama : '') + '"></label>' +
      '<label>Durasi (menit)<input id="pf-dur" type="number" min="5" value="' + (p ? p.durasi_menit : 90) + '"></label>' +
      '<label>Jadwal buka (WIB)<input id="pf-buka" type="datetime-local" value="' + dtl(p && p.jadwal_buka) + '"></label>' +
      '<label>Jadwal tutup (WIB)<input id="pf-tutup" type="datetime-local" value="' + dtl(p && p.jadwal_tutup) + '"></label>' +
      '<label>Kelas peserta (kosong = semua)<input id="pf-kelas" placeholder="6A, 6B" value="' + esc(p ? p.kelas : '') + '"></label>' +
      '<label>KKM paket (kosong = umum)<input id="pf-kkm" type="number" value="' + (p ? p.kkm_paket : '') + '"></label>' +
      '<label>Urutan soal bagi siswa<select id="pf-acak"><option value="ya"' + (!p || p.acak_efektif === 'ya' ? ' selected' : '') + '>Acak (tiap siswa berbeda)</option><option value="tidak"' + (p && p.acak_efektif === 'tidak' ? ' selected' : '') + '>Urut sesuai nomor soal</option></select></label></div>' +
      '<div style="height:10px"></div><button class="btn sm" id="pf-simpan">Simpan</button> <button class="btn sm line" id="pf-batal">Batal</button></div>';
    var f = $('#p-form'); f.innerHTML = h;
    function kodeOtomatis() { if (!baru) return; var m = $('#pf-mapel').value.split('|'), n = Math.max(1, +$('#pf-no').value || 1); $('#pf-kode').value = m[0] + '-P' + (n < 10 ? '0' : '') + n; $('#pf-nama').placeholder = 'Tryout TKA ' + m[1] + ' Paket ' + n; }
    if (baru) { $('#pf-mapel').onchange = kodeOtomatis; $('#pf-no').oninput = kodeOtomatis; kodeOtomatis(); }
    $('#pf-batal').onclick = function () { f.innerHTML = ''; };
    $('#pf-simpan').onclick = function () {
      var mapel = baru ? $('#pf-mapel').value.split('|')[1] : $('#pf-mapel-t').value.trim(), kode = baru ? $('#pf-kode').value.trim() : p.pk;
      var d = { kode: kode, mapel: mapel, nama: $('#pf-nama').value.trim() || $('#pf-nama').placeholder || kode, durasi_menit: +$('#pf-dur').value || 90, jadwal_buka: $('#pf-buka').value.replace('T', ' '), jadwal_tutup: $('#pf-tutup').value.replace('T', ' '), kelas: $('#pf-kelas').value.trim(), kkm: $('#pf-kkm').value, acak_soal: $('#pf-acak').value };
      api('guru_paket_simpan', { baru: baru, data: d }).then(function (r) { if (!r.ok) throw new Error(r.error); PK = r.pk; return muat(); }).then(function () { toast('Paket disimpan'); }).catch(function (e) { toast(e.message); });
    };
  }

  /* ---------- riwayat siswa (semua paket) ---------- */
  function rRiwayat() {
    var R = D.riwayat, rows = R.siswa.filter(function (x) { return !filterKelas || x.kelas === filterKelas; });
    var h = '<div class="row"><select id="f-kelas">' + kelasOpt() + '</select><button class="btn sm" id="b-csv-r">Unduh Excel</button><span class="small">Nilai tiap siswa di semua paket yang bukan draf. Nilai paket lama tetap tersimpan.</span></div>';
    if (!R.paket.length) { $('#t-riwayat').innerHTML = h + '<div class="msg info">Belum ada paket yang aktif.</div>'; return; }
    h += '<div class="tw"><table class="t"><tr><th>No</th><th>Nama</th><th>Kelas</th>' + R.paket.map(function (k) { return '<th class="n">' + esc(k) + '</th>'; }).join('') + '<th class="n">Rata²</th></tr>';
    rows.forEach(function (x, i) {
      var v = R.paket.map(function (k) { return x.nilai[k]; }).filter(function (n) { return n != null; });
      h += '<tr><td>' + (i + 1) + '</td><td>' + esc(x.nama) + '</td><td>' + esc(x.kelas) + '</td>' + R.paket.map(function (k) { var n = x.nilai[k]; return '<td class="n">' + (n == null ? '<span class="small">—</span>' : '<b>' + num(n) + '</b>') + '</td>'; }).join('') + '<td class="n">' + (v.length ? num(v.reduce(function (a, b) { return a + b; }, 0) / v.length) : '') + '</td></tr>';
    });
    $('#t-riwayat').innerHTML = h + '</table></div>';
    $('#f-kelas').onchange = function () { filterKelas = this.value; rRiwayat(); };
    $('#b-csv-r').onclick = function () { jalankan(this, function () { return window.UjianExcel.riwayat(D, rows, { kelas: filterKelas }); }, 'Excel'); };
  }

  /* ---------- awal ---------- */
  try { var p = sessionStorage.getItem('g_pin'); if (p) { PIN = p; muat().then(function () { gantiTab('paket'); }).catch(function () { PIN = ''; }); } } catch (e) {}
  var prevMuat = muat; // setelah login pertama aktifkan auto-refresh
  $('#g-form').addEventListener('submit', function () { setTimeout(function () { if (D) gantiTab(tab); }, 1200); });
})();
