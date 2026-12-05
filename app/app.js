/* Aplikasi pemandu produksi konten. Tanpa framework: render ulang per halaman, data dari /api. */
"use strict";

const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const app = $("#app");
const fmt = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
const dtk = (s) => `${(+s).toFixed(1).replace(".", ",")} dtk`;
const words = (t) => (t ?? "").split(/\s+/).filter(Boolean);
const norm = (s) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "");

let INFO = { studioPort: 3123, status: [] };
let timers = [];
const clearTimers = () => {
  timers.forEach((t) => clearInterval(t));
  timers = [];
};

const toast = (msg) => {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toast.h);
  toast.h = setTimeout(() => t.classList.remove("show"), 2600);
};

const api = async (path, opts = {}) => {
  const res = await fetch(path, { ...opts, headers: { "Content-Type": "application/json", ...(opts.headers ?? {}) } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
  return data;
};
const studioUrl = (id) => (INFO.studioUrl ? `${INFO.studioUrl.replace(/\/+$/, "")}/${id}` : `${location.protocol}//${location.hostname}:${INFO.studioPort}/${id}`);

/**
 * Unggah video per potongan 20 MB (batas Cloudflare 100 MB per request; juga lebih tahan koneksi putus).
 * Setiap potongan dicoba ulang sampai 4 kali. onProgress(0..1).
 */
const uploadVideo = async (slug, blob, name, { dariBrowser = false, onProgress = () => {} } = {}) => {
  const CHUNK = 20 * 1024 * 1024;
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  const base = `/api/konten/${slug}/upload?nama=${encodeURIComponent(name)}&id=${id}${dariBrowser ? "&dariBrowser=1" : ""}`;
  const send1 = (offset, part, last) =>
    new Promise((resolve, reject) => {
      const x = new XMLHttpRequest();
      x.open("POST", `${base}&offset=${offset}${last ? "&selesai=1" : ""}`);
      x.upload.onprogress = (e) => onProgress(Math.min(1, (offset + e.loaded) / blob.size));
      x.onload = () => {
        let data = {};
        try {
          data = JSON.parse(x.responseText || "{}");
        } catch {}
        if (x.status === 409) return resolve({ resync: data.size ?? 0 });
        if (x.status >= 300) return reject(Object.assign(new Error(data.error ?? `Unggah gagal (HTTP ${x.status})`), { fatal: x.status < 500 }));
        resolve(data);
      };
      x.onerror = () => reject(new Error("Koneksi terputus"));
      x.send(part);
    });
  let offset = 0;
  for (;;) {
    const end = Math.min(blob.size, offset + CHUNK);
    const last = end >= blob.size;
    let r, err;
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        r = await send1(offset, blob.slice(offset, end), last);
        err = null;
        break;
      } catch (e) {
        err = e;
        if (e.fatal) break;
        await new Promise((ok) => setTimeout(ok, 1500 * (attempt + 1)));
      }
    }
    if (err) throw err;
    if (r.resync !== undefined) {
      offset = r.resync;
      continue;
    }
    if (last) return r;
    offset = end;
  }
};

const STATUS_LABEL = {
  ide: "Ide",
  konsep: "Konsep",
  "siap-rekam": "Siap rekam",
  produksi: "Produksi",
  "siap-render": "Siap render",
  "siap-posting": "Siap posting",
  terposting: "Terposting",
};
const statusBadge = (s) => {
  const cls = { konsep: "", "siap-rekam": "info", produksi: "warn", "siap-render": "warn", "siap-posting": "ok", terposting: "ok" }[s] ?? "";
  return `<span class="badge ${cls}">${esc(STATUS_LABEL[s] ?? s)}</span>`;
};
const PLACEHOLDER = /^Tulis /;

// ------------------------------------------------------------------ kerangka
const shell = (inner) => {
  app.innerHTML = `
    <header class="top"><div class="wrap">
      <a class="brand" href="#/"><i></i>Produksi Konten</a>
      <a class="studio" href="${esc(studioUrl(""))}" target="_blank" rel="noopener">Buka Remotion Studio ↗</a>
    </div></header>
    <main class="wrap">${inner}</main>`;
};

// ------------------------------------------------------------------ beranda
const NEXT = {
  konsep: "Lanjut: tulis naskah",
  ide: "Lanjut: tulis naskah",
  "siap-rekam": "Lanjut: rekam pakai brief & teleprompter",
  produksi: "Lanjut: cek potongan & render",
  "siap-render": "Lanjut: render",
  "siap-posting": "Lanjut: jadwalkan & posting",
  terposting: "Selesai",
};
const STEP_FOR = { konsep: "naskah", ide: "naskah", "siap-rekam": "rekam", produksi: "potong", "siap-render": "render", "siap-posting": "posting", terposting: "posting" };

const home = async () => {
  shell(`<p class="muted">Memuat…</p>`);
  const list = await api("/api/konten");
  const cols = [
    ["Naskah", ["ide", "konsep"]],
    ["Siap rekam", ["siap-rekam"]],
    ["Produksi", ["produksi", "siap-render"]],
    ["Posting", ["siap-posting", "terposting"]],
  ];
  const card = (k) => `
    <a class="kcard" href="#/k/${esc(k.slug)}/${STEP_FOR[k.status] ?? "naskah"}">
      <div class="t">${esc(k.title)}</div>
      <div class="row small">${statusBadge(k.status)}${k.durasi ? `<span class="muted">±${Math.round(k.durasi)} dtk</span>` : ""}${k.jadwal?.date ? `<span class="muted">📅 ${esc(k.jadwal.date)}</span>` : ""}</div>
      <div class="next">${esc(NEXT[k.status] ?? "Buka")} →</div>
    </a>`;
  shell(`
    <div class="row between">
      <div><h1>Konten video</h1><p class="muted">Satu konten = satu video. Ikuti langkahnya dari kiri ke kanan.</p></div>
      <button class="btn primary" id="new">＋ Konten baru</button>
    </div>
    <div class="flow">
      <div><b>1</b>Ide & naskah: apa yang diucapkan</div>
      <div><b>2</b>Brief rekaman: rekam seperti apa</div>
      <div><b>3</b>Rekam (teleprompter) & unggah</div>
      <div><b>4</b>Potong otomatis: cek take & jeda</div>
      <div><b>5</b>Animasi menempel ke kata</div>
      <div><b>6</b>Render video</div>
      <div><b>7</b>Jadwal & caption posting</div>
    </div>
    <div class="board">
      ${cols
        .map(([name, st]) => {
          const items = list.filter((k) => st.includes(k.status));
          return `<section class="col"><h3>${name} <span class="muted">${items.length}</span></h3>${items.map(card).join("") || `<div class="empty">Belum ada</div>`}</section>`;
        })
        .join("")}
    </div>`);
  $("#new").onclick = newModal;
};

const newModal = () => {
  const m = document.createElement("div");
  m.className = "modal";
  m.innerHTML = `
    <form class="card stack">
      <h2>Konten baru</h2>
      <label class="field">Judul (untuk Anda sendiri)<input type="text" name="title" required placeholder="mis. 3 hook yang bikin orang berhenti scroll" /></label>
      <label class="field">Pesan utama: satu kalimat, apa yang harus diingat penonton?<textarea name="ide" rows="2" placeholder="mis. Hook terbaik langsung menyebut masalah penonton dalam 3 detik pertama"></textarea></label>
      <label class="field">Pilar konten<input type="text" name="pilar" placeholder="mis. Edukasi konten" /></label>
      <p class="small muted">Setelah dibuat, Anda akan langsung menulis naskah. Kerangka hook → masalah → solusi → payoff → CTA sudah disiapkan.</p>
      <div class="row" style="justify-content:flex-end"><button type="button" class="btn ghost" id="x">Batal</button><button class="btn primary">Buat & tulis naskah →</button></div>
    </form>`;
  document.body.append(m);
  $("input", m).focus();
  $("#x", m).onclick = () => m.remove();
  m.onclick = (e) => {
    if (e.target === m) m.remove();
  };
  $("form", m).onsubmit = async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    try {
      const { slug } = await api("/api/konten", { method: "POST", body: JSON.stringify(f) });
      m.remove();
      location.hash = `#/k/${slug}/naskah`;
    } catch (err) {
      toast(err.message);
    }
  };
};

// ------------------------------------------------------------------ halaman konten
const STEPS = [
  ["naskah", "Naskah"],
  ["brief", "Brief rekaman"],
  ["rekam", "Rekam & unggah"],
  ["potong", "Cek potongan"],
  ["animasi", "Animasi"],
  ["render", "Render"],
  ["posting", "Posting"],
];
const rank = (s) => Object.keys(STATUS_LABEL).indexOf(s);

let K = null; // data konten aktif
const save = (() => {
  let h, pending = {};
  return (patch, { now = false, quiet = false } = {}) => {
    Object.assign(pending, patch);
    Object.assign(K.sb, patch);
    const el = $("#saved");
    if (el) el.textContent = "Menyimpan…";
    clearTimeout(h);
    const run = async () => {
      const body = pending;
      pending = {};
      try {
        const r = await api(`/api/konten/${K.slug}`, { method: "PUT", body: JSON.stringify(body) });
        K.summary = r.summary;
        if ($("#saved")) $("#saved").textContent = "Tersimpan ✓";
        if (!quiet && now) toast("Tersimpan");
      } catch (e) {
        if ($("#saved")) $("#saved").textContent = "Gagal menyimpan";
        toast(e.message);
      }
    };
    if (now) return run();
    h = setTimeout(run, 700);
  };
})();

const setStatus = async (status) => {
  await save({ post: { ...K.sb.post, status } }, { now: true, quiet: true });
};

const stepDone = (key) => {
  const sb = K.sb;
  const st = rank(sb.post?.status ?? "konsep");
  return {
    naskah: (sb.naskah ?? []).length > 0 && !(sb.naskah ?? []).some((l) => PLACEHOLDER.test(l.teks)) && st >= rank("siap-rekam"),
    brief: st >= rank("siap-rekam"),
    rekam: !!sb.potong?.sumber || K.summary.mode === "final",
    potong: sb.potong?.status === "cek" || (K.summary.mode === "final" && !sb.potong),
    animasi: (sb.scenes ?? []).length > 0,
    render: K.out.some((o) => !o.file.includes("-animatik")),
    posting: st >= rank("terposting") || !!sb.post?.schedule?.date,
  }[key];
};

const konten = async (slug, step) => {
  clearTimers();
  K = { slug, ...(await api(`/api/konten/${slug}`)) };
  step = STEPS.some(([k]) => k === step) ? step : "naskah";
  shell(`
    <div class="head">
      <a href="#/" class="small muted noprint">← Semua konten</a>
      <input class="title" id="title" value="${esc(K.sb.title)}" aria-label="Judul" />
      <div class="row small">${statusBadge(K.sb.post?.status ?? "konsep")}
        <span class="muted">${K.summary.durasi ? `±${Math.round(K.summary.durasi)} dtk` : ""} · mode ${K.summary.mode === "final" ? "FINAL (rekaman asli)" : "KONSEP (belum ada rekaman)"}</span>
        <span id="saved" class="saved"></span></div>
    </div>
    <nav class="steps">${STEPS.map(([k, label], i) => `<a href="#/k/${slug}/${k}" class="${k === step ? "on" : ""} ${stepDone(k) ? "done" : ""}"><span class="n">${stepDone(k) && k !== step ? "✓" : i + 1}</span>${label}</a>`).join("")}</nav>
    <section id="step"></section>`);
  $("#title").onchange = (e) => save({ title: e.target.value });
  await PAGES[step]($("#step"));
};

const nextBtn = (to, label) => `<a class="btn primary" href="#/k/${K.slug}/${to}">${label} →</a>`;

// ---------- 1. NASKAH
const estLine = (teks, tempo) => (words(teks).length * 60) / tempo;
const PAGES = {};
PAGES.naskah = async (el) => {
  const sb = K.sb;
  const tempo = () => sb.tempo ?? 150;
  const lineMeta = (l, i) => {
    const d = estLine(l.teks, tempo());
    const n = words(l.teks).length;
    const warn = [];
    if (PLACEHOLDER.test(l.teks)) warn.push(`<span class="badge warn">masih contoh, ganti dengan kalimat Anda</span>`);
    if (i === 0 && d > 3.5) warn.push(`<span class="badge warn">hook ${dtk(d)}, usahakan ≤ 3 dtk</span>`);
    if (n > 25) warn.push(`<span class="badge warn">kalimat panjang, pecah jadi dua</span>`);
    return `<span class="badge">${n} kata</span><span class="badge">±${dtk(d)}</span>${warn.join("")}`;
  };
  const totalHtml = () => {
    const lines = sb.naskah ?? [];
    const total = lines.reduce((n, l) => n + estLine(l.teks, tempo()), 0);
    return `<b>Total ±${dtk(total)}</b> <span class="muted small">· ${lines.reduce((n, l) => n + words(l.teks).length, 0)} kata · Reels/TikTok ideal 15–45 dtk</span>`;
  };
  const draw = () => {
    const lines = sb.naskah ?? [];
    el.innerHTML = `
      <div class="grid2">
        <div class="stack">
          <div class="why">Tulis <b>persis kalimat yang akan Anda ucapkan</b>. Naskah ini menjadi dasar semuanya: brief rekaman, teleprompter, animasi, dan pemotongan otomatis. Satu baris = satu kalimat/take.</div>
          <div class="card tight"><label class="field">Pesan utama video<input type="text" id="ide" value="${esc(sb.ide ?? "")}" placeholder="Satu kalimat: apa yang harus diingat penonton?" /></label></div>
          ${lines
            .map((l, i) => {
              return `
              <div class="card tight line" data-i="${i}">
                <div class="no">${i + 1}</div>
                <div>
                  <textarea class="teks" rows="2" placeholder="Kalimat yang diucapkan…">${esc(l.teks)}</textarea>
                  <div class="sub">
                    <input type="text" class="beat" list="beats" value="${esc(l.beat ?? "")}" placeholder="Fungsi (Hook…)" />
                    <input type="text" class="arahan" value="${esc(l.arahan ?? "")}" placeholder="Arahan gaya/gestur saat rekam (opsional)" />
                  </div>
                  <div class="meta">${lineMeta(l, i)}</div>
                </div>
                <div class="tools">
                  <button class="icon-btn" data-a="up" title="Naik">↑</button>
                  <button class="icon-btn" data-a="down" title="Turun">↓</button>
                  <button class="icon-btn" data-a="del" title="Hapus">✕</button>
                </div>
              </div>`;
            })
            .join("")}
          <datalist id="beats"><option>Hook</option><option>Masalah</option><option>Penekanan</option><option>Solusi</option><option>Isi</option><option>Bukti</option><option>Payoff</option><option>CTA</option></datalist>
          <button class="btn" id="add">＋ Tambah kalimat</button>
          <div class="card tight total row between">
            <div id="total">${totalHtml()}</div>
            <label class="row small">Tempo bicara <input type="range" id="tempo" min="100" max="190" step="5" value="${tempo()}" /> <b id="tv">${tempo()}</b> kata/menit</label>
          </div>
          <div class="row between noprint">
            <label class="check small"><input type="checkbox" id="auto" ${sb.adeganOtomatis !== false && sb.template === "storyboard" ? "checked" : ""} ${sb.template !== "storyboard" ? "disabled" : ""}/> Susun adegan animasi otomatis dari naskah ${sb.template !== "storyboard" ? "(template ini diatur di Studio)" : ""}</label>
            <button class="btn primary" id="final">Naskah final, lanjut ke brief rekaman →</button>
          </div>
        </div>
        <aside class="card tips">
          <h3>Resep naskah yang ditonton sampai habis</h3>
          <ul>
            <li><b>Hook (0–3 dtk):</b> langsung sebut masalah atau hasil. Tanpa salam, tanpa perkenalan.</li>
            <li><b>Masalah:</b> kesalahan yang dialami penonton. Bikin mereka merasa "ini aku".</li>
            <li><b>Tunda jawaban:</b> lempar pertanyaan, jangan langsung kasih solusi.</li>
            <li><b>Solusi:</b> 2–3 langkah pendek. Satu langkah per kalimat.</li>
            <li><b>Payoff:</b> hasilnya, di akhir, supaya orang bertahan.</li>
            <li><b>CTA:</b> satu ajakan saja (simpan / ikuti / komentar).</li>
          </ul>
          <p class="small muted" style="margin-top:10px">Tulis seperti bicara, bukan seperti menulis artikel. Bacakan keras-keras: kalau tersandung, sederhanakan.</p>
        </aside>
      </div>`;
    bind();
  };
  const commit = (redraw = false) => {
    save({ naskah: sb.naskah, tempo: sb.tempo, ide: sb.ide });
    if (redraw) draw();
  };
  const bind = () => {
    $("#ide").oninput = (e) => {
      sb.ide = e.target.value;
      commit();
    };
    $$(".line").forEach((row) => {
      const i = +row.dataset.i;
      const l = sb.naskah[i];
      $(".teks", row).oninput = (e) => {
        l.teks = e.target.value;
        commit();
        $(".meta", row).innerHTML = lineMeta(l, i);
        $("#total").innerHTML = totalHtml();
      };
      $(".beat", row).oninput = (e) => ((l.beat = e.target.value), commit());
      $(".arahan", row).oninput = (e) => ((l.arahan = e.target.value), commit());
      $$("[data-a]", row).forEach(
        (b) =>
          (b.onclick = () => {
            const a = b.dataset.a;
            if (a === "del" && !confirm("Hapus kalimat ini?")) return;
            if (a === "del") sb.naskah.splice(i, 1);
            if (a === "up" && i > 0) [sb.naskah[i - 1], sb.naskah[i]] = [sb.naskah[i], sb.naskah[i - 1]];
            if (a === "down" && i < sb.naskah.length - 1) [sb.naskah[i + 1], sb.naskah[i]] = [sb.naskah[i], sb.naskah[i + 1]];
            commit(true);
          }),
      );
    });
    $("#add").onclick = () => {
      sb.naskah = [...(sb.naskah ?? []), { beat: "", teks: "", arahan: "" }];
      draw();
      $$(".line .teks").pop()?.focus();
    };
    $("#tempo").oninput = (e) => {
      sb.tempo = +e.target.value;
      $("#tv").textContent = sb.tempo;
    };
    $("#tempo").onchange = () => commit(true);
    $("#auto").onchange = (e) => save({ adeganOtomatis: e.target.checked }, { now: true });
    $("#final").onclick = async () => {
      const bad = sb.naskah.filter((l) => !l.teks.trim() || PLACEHOLDER.test(l.teks));
      if (bad.length) return toast(`Masih ada ${bad.length} kalimat kosong/contoh. Ganti dulu.`);
      await save({ naskah: sb.naskah }, { now: true, quiet: true });
      if (rank(sb.post?.status ?? "konsep") < rank("siap-rekam")) await setStatus("siap-rekam");
      location.hash = `#/k/${K.slug}/brief`;
    };
  };
  draw();
};

// ---------- 2. BRIEF REKAMAN
// Tandai kata pemicu sesuai urutan: tiap pemicu hanya menandai kemunculan pertamanya setelah pemicu sebelumnya.
const markTakes = (takes, pemicu) => {
  const queue = pemicu.map((p) => words(p).map(norm)).filter((p) => p.length);
  let q = 0;
  return takes.map((t) => {
    const ws = words(t.teks);
    const on = new Set();
    for (let i = 0; i < ws.length && q < queue.length; i++) {
      const p = queue[q];
      if (p.every((w, k) => norm(ws[i + k] ?? "") === w)) {
        p.forEach((_, k) => on.add(i + k));
        i += p.length - 1;
        q++;
      }
    }
    return ws.map((w, i) => (on.has(i) ? `<mark>${esc(w)}</mark>` : esc(w))).join(" ");
  });
};
PAGES.brief = async (el) => {
  const K2 = await api(`/api/konten/${K.slug}`);
  const b = K2.brief;
  if (!b) {
    el.innerHTML = `<div class="card">Brief belum bisa dibuat: ${esc(K2.briefError ?? "naskah kosong")}. ${nextBtn("naskah", "Tulis naskah")}</div>`;
    return;
  }
  const r = K.sb.rekaman ?? {};
  const marked = markTakes(b.takes, b.pemicu);
  const checks = JSON.parse(localStorage.getItem(`cek-${K.slug}`) ?? "{}");
  el.innerHTML = `
    <div class="stack">
      <div class="why noprint">Halaman ini memberi tahu <b>footage seperti apa yang harus direkam</b>. Kirim/cetak untuk orang yang merekam, atau buka teleprompter di HP saat merekam.</div>
      <div class="stats">
        <div><span class="muted small">Perkiraan durasi</span><b>${Math.round(b.durasi)} dtk</b></div>
        <div><span class="muted small">Jumlah take</span><b>${b.takes.length}</b></div>
        <div><span class="muted small">Wajah tampil</span><b>${b.takes.filter((t) => t.wajah).length} take</b></div>
        <div><span class="muted small">Tempo</span><b>${b.tempo}</b><span class="small muted">kata/menit</span></div>
      </div>
      <div class="grid2">
        <div class="card">
          <div class="row between"><h2>Yang diucapkan, per take</h2><span class="small muted">Kata <mark style="background:var(--accent);padding:0 4px;border-radius:4px">berwarna</mark> memicu animasi; ucapkan persis</span></div>
          ${b.takes
            .map(
              (t, ti) => `
            <div class="take">
              <div class="no">${t.no}</div>
              <div>
                <div class="row small">${t.beat ? `<span class="badge accent">${esc(t.beat)}</span>` : ""}<span class="badge ${t.wajah ? "info" : ""}">${t.wajah ? "📷 " + esc(t.tampil) : "🎙 Suara saja (layar grafis)"}</span><span class="muted">±${dtk(t.durasi)}</span></div>
                <div class="say">“${marked[ti]}”</div>
                ${t.arahan ? `<div class="dir">${esc(t.arahan)}</div>` : ""}
              </div>
            </div>`,
            )
            .join("")}
          <p class="small muted" style="margin-top:10px">“Suara saja” artinya layar diisi grafis, tapi tetap rekam wajah karena suaranya dipakai.</p>
        </div>
        <div class="stack">
          <div class="card stack">
            <h2>Persiapan</h2>
            ${[
              ["lokasi", "Lokasi / latar", "Ruangan terang, latar polos"],
              ["framing", "Framing kamera", "HP tegak, kepala sampai dada"],
              ["pakaian", "Pakaian", "Warna polos kontras dengan latar"],
              ["audio", "Audio", "Mic dekat, ruangan tidak bergema"],
              ["catatan", "Catatan lain", ""],
            ]
              .map(([k, label, ph]) => `<label class="field">${label}<input type="text" data-r="${k}" value="${esc(r[k] ?? "")}" placeholder="${esc(ph)}" /></label>`)
              .join("")}
          </div>
          <div class="card stack">
            <h2>Checklist sebelum rekam</h2>
            ${b.checklist.map((c, i) => `<label class="check"><input type="checkbox" data-c="${i}" ${checks[i] ? "checked" : ""}/> <span>${esc(c)}</span></label>`).join("")}
          </div>
        </div>
      </div>
      <div class="row between noprint">
        <button class="btn" onclick="print()">🖨 Cetak / simpan PDF</button>
        <div class="row"><a class="btn accent" href="#/rec/${K.slug}">🎥 Rekam (kamera + teleprompter)</a>${nextBtn("rekam", "Sudah siap, rekam & unggah")}</div>
      </div>
    </div>`;
  $$("[data-r]", el).forEach((i) => (i.oninput = () => save({ rekaman: { ...(K.sb.rekaman ?? {}), [i.dataset.r]: i.value } })));
  $$("[data-c]", el).forEach(
    (c) =>
      (c.onchange = () => {
        checks[c.dataset.c] = c.checked;
        localStorage.setItem(`cek-${K.slug}`, JSON.stringify(checks));
      }),
  );
};

// ---------- 3. REKAM & UNGGAH
const phoneUrl = (slug) => {
  const ip = INFO.hostIp || INFO.ips?.[0] || localStorage.getItem("ipLaptop") || "";
  // Dibuka lewat domain HTTPS (mis. Cloudflare Tunnel): tautan yang sama langsung bisa dipakai di HP.
  if (location.protocol === "https:") return `${location.origin}/#/rec/${slug}`;
  return ip && INFO.httpsPort ? `https://${ip}:${INFO.httpsPort}/#/rec/${slug}` : "";
};
PAGES.rekam = async (el) => {
  const cur = K.sb.potong?.sumber;
  const needIp = location.protocol !== "https:" && !INFO.hostIp && !INFO.ips?.length;
  el.innerHTML = `
    <div class="grid2">
      <div class="stack">
        <div class="card stack recstart">
          <h2>🎥 Rekam di sini: kamera + teleprompter</h2>
          <p class="muted small">Kamera dan naskah tampil di satu layar. Teks berjalan di dekat lensa supaya mata tetap terlihat menatap kamera. Selesai merekam, tinggal tekan <b>Pakai &amp; unggah</b>: rekaman langsung masuk dan dipotong otomatis.</p>
          <div class="row">
            <a class="btn primary big" href="#/rec/${K.slug}">● Rekam dengan kamera perangkat ini</a>
          </div>
          <div class="phone">
            <b>Rekam pakai kamera HP</b> (lebih bagus dari webcam laptop)
            ${
              location.protocol === "https:" && location.port !== String(INFO.httpsPort)
                ? `<ol class="small">
              <li>Kirim tautan ini ke HP (mis. WhatsApp ke diri sendiri). Bisa dibuka dari mana saja, tidak harus satu Wi-Fi:
                <div class="row" style="margin-top:6px"><code id="purl">${esc(phoneUrl(K.slug))}</code><button class="btn" id="cpy">Salin</button></div></li>
              <li>Izinkan kamera &amp; mikrofon, lalu rekam.</li>
            </ol>`
                : INFO.httpsPort
                ? `<ol class="small">
              ${needIp ? `<li>Isi IP laptop: <input type="text" id="ip" placeholder="mis. 192.168.1.7" value="${esc(localStorage.getItem("ipLaptop") ?? "")}" style="width:170px;padding:5px 8px" /> <span class="muted">(Windows: Pengaturan → Wi-Fi → Properti → IPv4)</span></li>` : ""}
              <li>Kirim tautan ini ke HP (mis. WhatsApp ke diri sendiri), buka di Chrome/Safari HP yang satu Wi-Fi dengan laptop:
                <div class="row" style="margin-top:6px"><code id="purl">${esc(phoneUrl(K.slug) || "isi IP laptop dulu")}</code><button class="btn" id="cpy">Salin</button></div></li>
              <li>Muncul peringatan “koneksi tidak aman/privat”: ketuk <b>Lanjutan → Lanjutkan ke situs</b>. Ini wajar: sertifikatnya buatan laptop Anda sendiri, cukup sekali.</li>
              <li>Izinkan kamera &amp; mikrofon, lalu rekam.</li>
            </ol>
            <p class="small muted">Tidak terbuka? Izinkan Docker Desktop di Windows Firewall (jaringan privat), dan pastikan HP tidak memakai data seluler.</p>`
                : `<p class="small muted">HTTPS belum aktif, jadi kamera HP tidak bisa dipakai lewat Wi-Fi. Jalankan <code>docker compose up -d --build</code> agar HTTPS (port 3443) aktif.</p>`
            }
          </div>
        </div>
        <div class="card stack">
          <h3>Atau unggah file rekaman</h3>
          <p class="muted small">Sudah merekam dengan aplikasi kamera biasa? Unggah apa adanya, <b>tanpa diedit</b>.</p>
          <label class="drop" id="drop"><input type="file" id="file" accept="video/*" hidden />
            <b>Seret file video ke sini</b><span class="muted small">atau klik untuk memilih file (.mp4 / .mov)</span></label>
          <div id="prog" hidden><div class="row between small"><span id="pname"></span><span id="ppct">0%</span></div><div class="bar"><i id="pbar"></i></div></div>
          ${cur ? `<p class="small">Rekaman sekarang: <code>${esc(cur.split("/").pop())}</code>. Rekaman/unggahan baru akan menggantikannya.</p>` : ""}
        </div>
      </div>
      <aside class="stack">
        <div class="card stack small">
          <h3>Tips saat merekam</h3>
          <ul class="tight">
            <li>HP tegak, kamera depan setinggi mata.</li>
            <li>Salah ucap? Ketuk <b>↺ Ulangi kalimat</b>, lalu ucapkan kalimat itu lagi dari awal. Tidak perlu berhenti merekam: take terakhir dipakai otomatis.</li>
            <li>Ketuk teks untuk menjeda/melanjutkan gulungan tanpa menghentikan rekaman.</li>
            <li>Ucapkan kata yang berwarna persis: animasi menempel di situ.</li>
          </ul>
          <a class="btn" href="#/k/${K.slug}/brief">Lihat brief rekaman</a>
          <a class="btn ghost" href="#/tp/${K.slug}">📜 Teleprompter saja (tanpa kamera)</a>
        </div>
      </aside>
    </div>`;
  if ($("#ip"))
    $("#ip").oninput = (e) => {
      localStorage.setItem("ipLaptop", e.target.value.trim());
      $("#purl").textContent = phoneUrl(K.slug) || "isi IP laptop dulu";
    };
  if ($("#cpy"))
    $("#cpy").onclick = async () => {
      const u = phoneUrl(K.slug);
      if (!u) return toast("Isi IP laptop dulu");
      try {
        await navigator.clipboard.writeText(u);
        toast("Tautan tersalin. Kirim ke HP.");
      } catch {
        prompt("Salin tautan ini:", u);
      }
    };
  const drop = $("#drop");
  const go = (file) => upload(file);
  $("#file").onchange = (e) => e.target.files[0] && go(e.target.files[0]);
  drop.ondragover = (e) => (e.preventDefault(), drop.classList.add("over"));
  drop.ondragleave = () => drop.classList.remove("over");
  drop.ondrop = (e) => {
    e.preventDefault();
    drop.classList.remove("over");
    if (e.dataTransfer.files[0]) go(e.dataTransfer.files[0]);
  };
  const upload = (file) => {
    if (!/^video\//.test(file.type) && !/\.(mp4|mov|m4v|webm|mkv)$/i.test(file.name)) return toast("Pilih file video");
    $("#prog").hidden = false;
    $("#pname").textContent = `${file.name} (${(file.size / 1e6).toFixed(0)} MB)`;
    const setP = (f) => {
      const p = Math.round(f * 100);
      $("#pbar").style.width = p + "%";
      $("#ppct").textContent = p < 100 ? p + "%" : "menyimpan…";
    };
    uploadVideo(K.slug, file, file.name, { onProgress: setP })
      .then(() => {
        toast("Rekaman terunggah. Menganalisis…");
        location.hash = `#/k/${K.slug}/potong`;
      })
      .catch((e) => toast(`${e.message}. Coba lagi.`));
  };
};

// ---------- 4. CEK POTONGAN
const ALASAN = (a) => (a === "take ulang" ? "bad" : a === "eee" ? "warn" : a === "di luar naskah" ? "warn" : a.startsWith("naskah") ? "ok" : "");
PAGES.potong = async (el) => {
  const draw = () => {
    const pt = K.sb.potong;
    if (!pt?.sumber) {
      el.innerHTML = `<div class="card stack"><h2>Belum ada rekaman</h2><p class="muted">Unggah rekaman dulu. Setelah itu sistem memotong take ulang, "eee", dan jeda panjang secara otomatis.</p><div>${nextBtn("rekam", "Unggah rekaman")}</div></div>`;
      return;
    }
    const busy = pt.status === "menunggu" || pt.status === "menganalisis";
    const kept = (pt.segmen ?? []).filter((s) => s.simpan);
    const dur = kept.reduce((n, s) => n + (s.sampai - s.dari), 0);
    const src = `/${pt.sumber.replace(/^\/+/, "")}`;
    el.innerHTML = `
      <div class="stack">
        <div class="status ${pt.status}">${busy ? `<span class="spin"></span>` : pt.status === "cek" ? "✂" : "⚠"}
          <div>${
            busy
              ? "Menganalisis rekaman… biasanya 1–5 menit. Halaman ini akan berubah sendiri."
              : pt.status === "cek"
                ? `Selesai dipotong. ${esc(pt.pesan ?? "")}`
                : `Analisis gagal: ${esc(pt.pesan ?? "")}`
          }</div></div>
        ${
          busy
            ? ""
            : `<div class="grid2">
          <div class="card stack">
            <div class="row between"><h2>Bagian rekaman</h2><span class="badge ok">Hasil: ${dtk(dur)}</span></div>
            <p class="small muted">Centang = masuk video. Klik ▶ untuk mendengar bagian itu. Merah = take yang diulang, kuning = perlu dicek.</p>
            <div>${(pt.segmen ?? [])
              .map(
                (s, i) => `
              <div class="seg ${s.simpan ? "" : "off"}" data-i="${i}">
                <input type="checkbox" ${s.simpan ? "checked" : ""} aria-label="Simpan bagian ${i + 1}" />
                <span class="tm small muted">${fmt(s.dari)}–${fmt(s.sampai)}</span>
                <span class="why2"><span class="badge ${ALASAN(s.alasan)}">${esc(s.alasan)}</span></span>
                <span class="tx">${esc(s.teks)}</span>
                <button class="icon-btn" data-play title="Putar">▶</button>
              </div>`,
              )
              .join("")}</div>
          </div>
          <aside class="stack">
            <div class="card stack">
              <video class="preview" id="pv" src="${esc(src)}" preload="metadata" playsinline controls></video>
              <button class="btn primary" id="playcut">▶ Putar hasil potong</button>
            </div>
            <div class="card stack small">
              <h3>Aturan pemotongan</h3>
              <label class="field">Potong jeda lebih dari (detik)<input type="number" id="jeda" min="0.1" max="3" step="0.05" value="${pt.jedaMaks ?? 0.4}" /></label>
              <label class="check"><input type="checkbox" id="eee" ${pt.buangEee !== false ? "checked" : ""}/> Buang "eee/emm/hmm"</label>
              <label class="check"><input type="checkbox" id="take" ${pt.takeTerakhir !== false ? "checked" : ""}/> Kalimat yang diulang: pakai take terakhir</label>
              <label class="check"><input type="checkbox" id="zoom" ${pt.zoomPotongan !== false ? "checked" : ""}/> Zoom bergantian di tiap potongan</label>
              <button class="btn" id="ulang">Terapkan & susun ulang</button>
              <p class="muted">Menyusun ulang mengembalikan semua centang ke saran sistem.</p>
            </div>
            ${nextBtn("animasi", "Lanjut ke animasi")}
          </aside>
        </div>`
        }
      </div>`;
    if (busy) return;
    const pv = $("#pv");
    let stopAt = null, queue = [];
    pv.ontimeupdate = () => {
      if (stopAt !== null && pv.currentTime >= stopAt) {
        if (queue.length) {
          const n = queue.shift();
          pv.currentTime = n.dari;
          stopAt = n.sampai;
        } else {
          pv.pause();
          stopAt = null;
        }
      }
    };
    const playRange = (list) => {
      if (!list.length) return;
      queue = list.slice(1);
      pv.currentTime = list[0].dari;
      stopAt = list[0].sampai;
      pv.play();
    };
    $$(".seg", el).forEach((row) => {
      const s = pt.segmen[+row.dataset.i];
      $("input", row).onchange = (e) => {
        s.simpan = e.target.checked;
        row.classList.toggle("off", !s.simpan);
        save({ potong: pt });
        const d = pt.segmen.filter((x) => x.simpan).reduce((n, x) => n + (x.sampai - x.dari), 0);
        $(".badge.ok", el).textContent = `Hasil: ${dtk(d)}`;
      };
      $("[data-play]", row).onclick = () => playRange([s]);
    });
    $("#playcut").onclick = () => playRange(pt.segmen.filter((s) => s.simpan));
    $("#ulang").onclick = async () => {
      Object.assign(pt, { jedaMaks: +$("#jeda").value, buangEee: $("#eee").checked, takeTerakhir: $("#take").checked, zoomPotongan: $("#zoom").checked, analisisUlang: true, status: "menunggu" });
      await save({ potong: pt }, { now: true, quiet: true });
      draw();
      poll();
    };
    $("#zoom").onchange = (e) => save({ potong: { ...pt, zoomPotongan: e.target.checked } });
  };
  const poll = () => {
    clearTimers();
    timers.push(
      setInterval(async () => {
        const d = await api(`/api/konten/${K.slug}`).catch(() => null);
        if (!d) return;
        const was = K.sb.potong?.status;
        K.sb = d.sb;
        K.summary = d.summary;
        const busy = ["menunggu", "menganalisis"].includes(d.sb.potong?.status);
        if (!busy) {
          clearTimers();
          konten(K.slug, "potong"); // gambar ulang seluruh halaman: status & mode (FINAL) ikut diperbarui
        } else if (d.sb.potong?.status !== was) draw();
      }, 2500),
    );
  };
  draw();
  if (["menunggu", "menganalisis"].includes(K.sb.potong?.status)) poll();
};

// ---------- 5. ANIMASI
const LAYOUT = { face: "Wajah penuh", split: "Atas grafis, bawah wajah", title: "Judul (suara saja)", bullets: "Daftar poin", stat: "Angka besar", cta: "Ajakan / tombol", broll: "B-roll" };
PAGES.animasi = async (el) => {
  const sb = K.sb;
  const draw = () => {
    el.innerHTML = `
      <div class="grid2">
        <div class="card stack">
          <div class="row between"><h2>Adegan</h2>${sb.template === "storyboard" ? `<button class="btn" id="regen">↻ Susun ulang dari naskah</button>` : ""}</div>
          <p class="small muted">Setiap adegan mulai saat kata di kolom “mulai” diucapkan. Kalau rekaman lebih cepat/lambat dari rencana, animasi ikut bergeser.</p>
          <div>${(sb.scenes ?? [])
            .map(
              (s) => `<div class="scene"><b>${esc(s.id)}</b><span><code>${esc(String(s.start))}</code></span><span class="badge">${esc(LAYOUT[s.layout] ?? s.layout)}</span><span>${esc(s.title ?? s.beat ?? "")}<br><span class="small muted">${esc(s.visual ?? "")}</span></span></div>`,
            )
            .join("") || `<div class="empty">Belum ada adegan</div>`}</div>
        </div>
        <aside class="stack">
          <div class="card stack">
            <h3>Lihat & rapikan animasi</h3>
            <p class="small muted">Pratinjau, ubah teks/warna/waktu, semuanya di Remotion Studio. Perubahan tersimpan otomatis ke konten ini.</p>
            <a class="btn accent" href="${esc(studioUrl(K.summary.id))}" target="_blank" rel="noopener">🎬 Buka di Studio ↗</a>
            ${
              sb.template === "storyboard"
                ? `<label class="check small"><input type="checkbox" id="auto" ${sb.adeganOtomatis !== false ? "checked" : ""}/> Susun ulang otomatis setiap naskah diubah. Matikan kalau sudah merapikan adegan di Studio.</label>`
                : `<p class="small muted">Template “${esc(sb.template)}” diatur khusus di Studio.</p>`
            }
          </div>
          <div class="card small"><b>Mode ${K.summary.mode === "final" ? "FINAL" : "KONSEP"}</b><p class="muted">${K.summary.mode === "final" ? "Animasi mengikuti ucapan di rekaman asli." : "Belum ada rekaman: waktu diperkirakan dari naskah, wajah diganti siluet (animatik)."}</p></div>
          ${nextBtn("render", "Lanjut ke render")}
        </aside>
      </div>`;
    $("#regen") &&
      ($("#regen").onclick = async () => {
        if (!confirm("Adegan akan disusun ulang dari naskah. Perubahan adegan di Studio akan hilang. Lanjut?")) return;
        const r = await api(`/api/konten/${K.slug}/adegan-otomatis`, { method: "POST" });
        sb.scenes = r.scenes;
        toast("Adegan disusun ulang");
        draw();
      });
    $("#auto") && ($("#auto").onchange = (e) => save({ adeganOtomatis: e.target.checked }, { now: true }));
  };
  draw();
};

// ---------- 6. RENDER
PAGES.render = async (el) => {
  const draw = () => {
    const j = K.job;
    const running = j?.state === "jalan";
    const konsep = K.summary.mode !== "final";
    el.innerHTML = `
      <div class="grid2">
        <div class="card stack">
          <h2>${konsep ? "Render animatik (tanpa rekaman)" : "Render video final"}</h2>
          <p class="small muted">${konsep ? "Belum ada rekaman, jadi hasilnya animatik untuk dikirim ke tim/klien. Unggah rekaman untuk video final." : "1080×1920, 30 fps, dengan suara. Biasanya 1–4 menit."}</p>
          ${running ? `<div class="bar"><i style="width:${j.progress}%"></i></div><p class="small">${j.progress}%: jangan tutup Docker.</p>` : `<div><button class="btn primary" id="go">▶ Render sekarang</button></div>`}
          ${j?.state === "gagal" ? `<div class="status gagal">Render gagal.</div><pre class="small" style="white-space:pre-wrap;max-height:200px;overflow:auto">${esc(j.log)}</pre>` : ""}
          ${K.out
            .map(
              (o) => `<div class="stack"><video class="preview" src="${esc(o.url)}?t=${o.mtime}" controls playsinline preload="metadata"></video>
              <div class="row between small"><span>${esc(o.file)} · ${new Date(o.mtime).toLocaleString("id-ID")}</span><a class="btn" href="${esc(o.url)}" download>⬇ Unduh</a></div></div>`,
            )
            .join("")}
        </div>
        <aside class="stack">${nextBtn("posting", "Lanjut ke posting")}</aside>
      </div>`;
    $("#go") &&
      ($("#go").onclick = async () => {
        try {
          await api(`/api/konten/${K.slug}/render`, { method: "POST" });
          K.job = { state: "jalan", progress: 0 };
          draw();
          poll();
        } catch (e) {
          toast(e.message);
        }
      });
  };
  const poll = () => {
    clearTimers();
    timers.push(
      setInterval(async () => {
        const d = await api(`/api/konten/${K.slug}`).catch(() => null);
        if (!d) return;
        Object.assign(K, { job: d.job, out: d.out, summary: d.summary, sb: d.sb });
        draw();
        if (d.job?.state !== "jalan") {
          clearTimers();
          if (d.job?.state === "selesai") toast("Render selesai");
        }
      }, 2000),
    );
  };
  draw();
  if (K.job?.state === "jalan") poll();
};

// ---------- 7. POSTING
const PLATFORMS = [
  ["instagram", "Instagram Reels"],
  ["tiktok", "TikTok"],
  ["youtube-shorts", "YouTube Shorts"],
  ["facebook", "Facebook Reels"],
];
PAGES.posting = async (el) => {
  const p = (K.sb.post = K.sb.post ?? {});
  const tags = (p.hashtags ?? []).join(" ");
  el.innerHTML = `
    <div class="grid2">
      <div class="card stack">
        <h2>Caption & jadwal</h2>
        <label class="field">Kalimat hook (3 detik pertama / teks cover)<input type="text" data-k="hook" value="${esc(p.hook ?? "")}" /></label>
        <label class="field">Caption <span class="muted" id="cc"></span><textarea data-k="caption" rows="8">${esc(p.caption ?? "")}</textarea></label>
        <label class="field">Hashtag (pisahkan dengan spasi)<input type="text" id="tags" value="${esc(tags)}" placeholder="#tipskonten #reelsindonesia" /></label>
        <div class="row">
          <label class="field" style="flex:1">CTA<input type="text" data-k="cta" value="${esc(p.cta ?? "")}" /></label>
          <label class="field" style="flex:1">Cover<input type="text" data-k="cover" value="${esc(p.cover ?? "")}" placeholder="mis. frame 1 dtk" /></label>
        </div>
        <div class="field">Platform<div class="row">${PLATFORMS.map(([k, l]) => `<label class="check"><input type="checkbox" data-p="${k}" ${(p.platforms ?? []).includes(k) ? "checked" : ""}/> ${l}</label>`).join("")}</div></div>
        <div class="row">
          <label class="field" style="flex:1">Tanggal tayang<input type="date" id="date" value="${esc(p.schedule?.date ?? "")}" /></label>
          <label class="field" style="flex:1">Jam<input type="time" id="time" value="${esc(p.schedule?.time ?? "")}" /></label>
        </div>
        <div class="row"><label class="field" style="flex:1">Pilar<input type="text" data-k="pillar" value="${esc(p.pillar ?? "")}" /></label>
        <label class="field" style="flex:1">Status<select id="st">${Object.entries(STATUS_LABEL).map(([k, l]) => `<option value="${k}" ${p.status === k ? "selected" : ""}>${l}</option>`).join("")}</select></label></div>
      </div>
      <aside class="stack">
        <div class="card stack">
          <button class="btn primary" id="copy">📋 Salin caption + hashtag</button>
          ${K.out[0] ? `<a class="btn" href="${esc(K.out[0].url)}" download>⬇ Unduh video</a>` : `<p class="small muted">Video belum dirender.</p>`}
          <button class="btn accent" id="posted">✓ Tandai sudah diposting</button>
        </div>
        <div class="card stack small">
          <h3>Kalender posting</h3>
          <p class="muted">Gabungkan semua konten ke kalender (bisa diimpor ke Google Calendar / HP, lengkap dengan pengingat).</p>
          <button class="btn" id="cal">📅 Buat kalender</button>
          <div id="calres"></div>
        </div>
      </aside>
    </div>`;
  const cc = () => ($("#cc").textContent = `(${(p.caption ?? "").length}/2200)`);
  cc();
  $$("[data-k]", el).forEach(
    (i) =>
      (i.oninput = () => {
        p[i.dataset.k] = i.value;
        if (i.dataset.k === "caption") cc();
        save({ post: p });
      }),
  );
  $("#tags").oninput = (e) => {
    p.hashtags = words(e.target.value).map((t) => (t.startsWith("#") ? t : "#" + t));
    save({ post: p });
  };
  $$("[data-p]", el).forEach(
    (c) =>
      (c.onchange = () => {
        p.platforms = $$("[data-p]", el).filter((x) => x.checked).map((x) => x.dataset.p);
        save({ post: p });
      }),
  );
  const sched = () => {
    const date = $("#date").value, time = $("#time").value;
    if (date) p.schedule = { date, ...(time ? { time } : {}) };
    else delete p.schedule;
    save({ post: p });
  };
  $("#date").onchange = sched;
  $("#time").onchange = sched;
  $("#st").onchange = (e) => ((p.status = e.target.value), save({ post: p }, { now: true }));
  $("#copy").onclick = async () => {
    const text = `${p.caption ?? ""}\n\n${(p.hashtags ?? []).join(" ")}`.trim();
    try {
      await navigator.clipboard.writeText(text);
      toast("Caption tersalin");
    } catch {
      prompt("Salin teks ini:", text);
    }
  };
  $("#posted").onclick = async () => {
    p.status = "terposting";
    await save({ post: p }, { now: true, quiet: true });
    toast("Ditandai terposting");
    konten(K.slug, "posting");
  };
  $("#cal").onclick = async () => {
    $("#calres").innerHTML = `<p class="muted">Membuat…</p>`;
    try {
      const r = await api("/api/kalender", { method: "POST" });
      $("#calres").innerHTML = r.files.map((f) => `<a class="btn" href="${esc(f.url)}" download>⬇ ${esc(f.file)}</a>`).join(" ");
    } catch (e) {
      $("#calres").innerHTML = `<p class="small" style="color:var(--bad)">${esc(e.message)}</p>`;
    }
  };
};

// ------------------------------------------------------------------ teleprompter
const teleprompter = async (slug) => {
  clearTimers();
  const { sb } = await api(`/api/konten/${slug}`);
  const conf = JSON.parse(localStorage.getItem("tp") ?? '{"size":48,"mirror":false}');
  let wpm = sb.tempo ?? 150, playing = false, last = 0, raf = 0;
  app.innerHTML = `
    <div class="tp ${conf.mirror ? "mirror" : ""}" id="tp">
      <a class="close" href="#/k/${esc(slug)}/rekam">✕ Tutup</a>
      <div class="scroll" id="sc" style="font-size:${conf.size}px">
        ${(sb.naskah ?? []).map((l, i) => `<div class="l"><small>${i + 1}. ${esc(l.beat ?? "")}</small>${esc(l.teks)}${l.arahan ? `<em>${esc(l.arahan)}</em>` : ""}</div>`).join("")}
        <div class="l"><small>Selesai</small>✓</div>
      </div>
      <div class="guide"></div>
      <div class="ctrl" id="ctrl">
        <button class="go" id="play">▶ Mulai</button>
        <button id="slow" title="Lebih lambat">−</button><span id="wpm"></span><button id="fast" title="Lebih cepat">＋</button>
        <button id="small" title="Huruf kecil">A−</button><button id="big" title="Huruf besar">A＋</button>
        <button id="mir" title="Cermin (untuk kaca teleprompter)">⇋</button>
        <button id="top" title="Ke awal">⤒</button>
      </div>
    </div>`;
  const sc = $("#sc"), tp = $("#tp");
  const totalWords = (sb.naskah ?? []).reduce((n, l) => n + words(l.teks).length, 0) || 1;
  const show = () => ($("#wpm").textContent = `${wpm} kata/mnt`);
  show();
  const persist = () => localStorage.setItem("tp", JSON.stringify(conf));
  const tick = (t) => {
    if (!playing) return;
    const dt = last ? (t - last) / 1000 : 0;
    last = t;
    const textH = sc.scrollHeight - window.innerHeight * 1.1;
    sc.scrollTop += (textH / totalWords) * (wpm / 60) * dt;
    raf = requestAnimationFrame(tick);
  };
  const stop = () => {
    playing = false;
    tp.classList.remove("playing");
    $("#play").textContent = "▶ Lanjut";
    cancelAnimationFrame(raf);
  };
  const start = () => {
    const c = document.createElement("div");
    c.className = "count";
    tp.append(c);
    let n = 3;
    c.textContent = n;
    const h = setInterval(() => {
      n--;
      if (n > 0) c.textContent = n;
      else {
        clearInterval(h);
        c.remove();
        playing = true;
        last = 0;
        tp.classList.add("playing");
        $("#play").textContent = "❚❚ Jeda";
        raf = requestAnimationFrame(tick);
      }
    }, 800);
  };
  const toggle = () => (playing ? stop() : start());
  $("#play").onclick = toggle;
  sc.onclick = toggle;
  $("#slow").onclick = () => ((wpm = Math.max(60, wpm - 10)), show());
  $("#fast").onclick = () => ((wpm = Math.min(260, wpm + 10)), show());
  $("#small").onclick = () => ((conf.size = Math.max(24, conf.size - 6)), (sc.style.fontSize = conf.size + "px"), persist());
  $("#big").onclick = () => ((conf.size = Math.min(110, conf.size + 6)), (sc.style.fontSize = conf.size + "px"), persist());
  $("#mir").onclick = () => ((conf.mirror = !conf.mirror), tp.classList.toggle("mirror", conf.mirror), persist());
  $("#top").onclick = () => (stop(), (sc.scrollTop = 0));
  document.onkeydown = (e) => {
    if (!$("#tp")) return (document.onkeydown = null);
    if (e.code === "Space") (e.preventDefault(), toggle());
    if (e.key === "ArrowUp") wpm = Math.min(260, wpm + 10), show();
    if (e.key === "ArrowDown") wpm = Math.max(60, wpm - 10), show();
  };
};

// ------------------------------------------------------------------ router
let cleanup = null; // dipasang halaman yang memegang sumber daya (kamera), dilepas saat pindah halaman
let leaveGuard = null; // kembalikan false untuk menolak pindah halaman (mis. rekaman belum diunggah)
let skipRoute = false;
let curHash = location.hash;
const route = async () => {
  if (skipRoute) return void (skipRoute = false);
  if (leaveGuard && !leaveGuard()) {
    skipRoute = true;
    location.hash = curHash;
    return;
  }
  leaveGuard = null;
  cleanup?.();
  cleanup = null;
  curHash = location.hash;
  clearTimers();
  document.onkeydown = null;
  const [, a, slug, step] = location.hash.replace(/^#/, "").split("/");
  try {
    if (a === "k" && slug) await konten(slug, step);
    else if (a === "tp" && slug) await teleprompter(slug);
    else if (a === "rec" && slug) await recorder(slug);
    else await home();
  } catch (e) {
    shell(`<div class="card"><h2>Ada masalah</h2><p class="muted">${esc(e.message)}</p><p style="margin-top:12px"><a class="btn" href="#/">← Kembali</a></p></div>`);
  }
  window.scrollTo(0, 0);
};
window.addEventListener("hashchange", route);
api("/api/info")
  .then((i) => (INFO = i))
  .catch(() => {})
  .finally(route);
