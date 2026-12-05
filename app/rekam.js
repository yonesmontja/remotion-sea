/* Perekam terpadu: kamera + teleprompter dalam satu layar, lalu unggah langsung ke konten.
   Memakai helper dari app.js ($, $$, api, esc, words, toast, app, INFO); dipanggil lewat route #/rec/<slug>. */
"use strict";

const pickMime = () =>
  ["video/mp4;codecs=avc1.42E01F,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"].find(
    (t) => window.MediaRecorder && MediaRecorder.isTypeSupported(t),
  ) ?? "";

const stampName = (ext) => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `rekaman-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.${ext}`;
};
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

// eslint-disable-next-line no-unused-vars
const recorder = async (slug) => {
  const { sb } = await api(`/api/konten/${slug}`);
  let conf = { size: 34, wpm: sb.tempo ?? 150, facing: "user" };
  try {
    conf = { ...conf, ...JSON.parse(localStorage.getItem("rec") ?? "{}"), wpm: sb.tempo ?? 150 };
  } catch {}
  const persist = () => {
    try {
      localStorage.setItem("rec", JSON.stringify({ size: conf.size, facing: conf.facing }));
    } catch {}
  };

  app.innerHTML = `
    <div class="rec" id="rec" data-state="idle">
      <video id="cam" playsinline muted autoplay></video>
      <div class="rec-prompt" id="pr">
        <div class="scroll" id="sc" style="font-size:${conf.size}px">
          ${(sb.naskah ?? [])
            .map((l, i) => `<div class="l"><small>${i + 1}${l.beat ? " · " + esc(l.beat) : ""}</small>${esc(l.teks)}${l.arahan ? `<em>${esc(l.arahan)}</em>` : ""}</div>`)
            .join("")}
          <div class="l end"><small>Selesai</small>Tekan ■ untuk berhenti</div>
        </div>
        <div class="guide"></div>
        <div class="paused" id="pz" hidden>Teks dijeda: ketuk untuk lanjut</div>
      </div>
      <div class="rec-top">
        <a class="x" href="#/k/${esc(slug)}/rekam" aria-label="Tutup">✕</a>
        <span class="tm" id="tm"></span>
        <span class="meter" title="Level suara"><i id="lvl"></i></span>
      </div>
      <div class="rec-ctrl">
        <div class="row1">
          <button id="slow" aria-label="Lebih lambat">−</button><span id="wpm"></span><button id="fast" aria-label="Lebih cepat">＋</button>
          <button id="small" aria-label="Huruf lebih kecil">A−</button><button id="big" aria-label="Huruf lebih besar">A＋</button>
        </div>
        <div class="row2">
          <button id="flip" class="side" aria-label="Ganti kamera">⟲<small>Kamera</small></button>
          <button class="rb" id="rb" aria-label="Mulai rekam"><i></i></button>
          <button id="again" class="side" aria-label="Ulangi kalimat" disabled>↺<small>Ulangi kalimat</small></button>
        </div>
      </div>
      <div class="rec-msg" id="msg" hidden></div>
      <div class="rec-review" id="rv" hidden>
        <video id="pv" playsinline controls></video>
        <div class="info small" id="rvinfo"></div>
        <div id="up" hidden><div class="bar"><i id="ub"></i></div><div class="small" id="ut">Mengunggah…</div></div>
        <div class="acts" id="acts">
          <button class="btn" id="redo">↺ Rekam ulang</button>
          <a class="btn" id="dl" download>⬇ Simpan ke perangkat</a>
          <button class="btn accent" id="use">✓ Pakai &amp; unggah</button>
        </div>
      </div>
    </div>`;

  const root = $("#rec"), cam = $("#cam"), sc = $("#sc"), msg = $("#msg");
  const setState = (s) => (root.dataset.state = s);
  const state = () => root.dataset.state;
  const totalWords = (sb.naskah ?? []).reduce((n, l) => n + words(l.teks).length, 0) || 1;
  const showWpm = () => ($("#wpm").textContent = `${conf.wpm} kata/mnt`);
  showWpm();

  let stream = null, rec = null, chunks = [], blob = null, blobUrl = null, t0 = 0, timer = 0, raf = 0, last = 0;
  let textOn = false, audioCtx = null, meterRaf = 0, wake = null, uploaded = false;

  const showMsg = (html) => {
    msg.innerHTML = html;
    msg.hidden = !html;
  };

  // ---------- kamera
  const stopStream = () => {
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
  };
  const meter = () => {
    cancelAnimationFrame(meterRaf);
    try {
      audioCtx?.close();
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const an = audioCtx.createAnalyser();
      an.fftSize = 512;
      audioCtx.createMediaStreamSource(stream).connect(an);
      const buf = new Uint8Array(an.fftSize);
      const loop = () => {
        an.getByteTimeDomainData(buf);
        let sum = 0;
        for (const v of buf) sum += ((v - 128) / 128) ** 2;
        const rms = Math.sqrt(sum / buf.length);
        const lvl = $("#lvl");
        if (!lvl) return;
        lvl.style.width = `${Math.min(100, rms * 400)}%`;
        lvl.classList.toggle("hot", rms > 0.2);
        meterRaf = requestAnimationFrame(loop);
      };
      loop();
    } catch {}
  };
  const startCam = async () => {
    stopStream();
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      showMsg(
        `<b>Kamera tidak bisa dibuka dari alamat ini.</b><br>Browser hanya mengizinkan kamera lewat <code>https://</code> atau <code>localhost</code>.` +
          (INFO.httpsPort ? `<br>Di HP, buka <code>https://IP-laptop:${INFO.httpsPort}/#/rec/${esc(slug)}</code> (tautannya ada di halaman Rekam).` : "") +
          `<br><a class="btn" href="#/k/${esc(slug)}/rekam">← Kembali</a>`,
      );
      return false;
    }
    const portrait = window.innerHeight >= window.innerWidth;
    const video = portrait
      ? { facingMode: conf.facing, width: { ideal: 1080 }, height: { ideal: 1920 }, frameRate: { ideal: 30 } }
      : { facingMode: conf.facing, aspectRatio: { ideal: 9 / 16 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } };
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video, audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } });
    } catch (e) {
      const why =
        e.name === "NotAllowedError"
          ? "Izin kamera/mikrofon ditolak. Buka pengaturan situs di browser (ikon gembok di samping alamat) → izinkan Kamera dan Mikrofon, lalu muat ulang."
          : e.name === "NotFoundError"
            ? "Kamera atau mikrofon tidak ditemukan di perangkat ini."
            : e.name === "NotReadableError"
              ? "Kamera sedang dipakai aplikasi lain. Tutup aplikasi kamera/Zoom/WhatsApp, lalu coba lagi."
              : e.message;
      showMsg(`<b>Kamera tidak bisa dibuka.</b><br>${esc(why)}<br><button class="btn" id="retry">Coba lagi</button>`);
      $("#retry").onclick = () => (showMsg(""), startCam());
      return false;
    }
    cam.srcObject = stream;
    cam.classList.toggle("mirror", conf.facing === "user");
    const s = stream.getVideoTracks()[0]?.getSettings?.() ?? {};
    $("#tm").textContent = s.width ? `${s.width}×${s.height}` : "";
    meter();
    return true;
  };

  // ---------- teks berjalan
  const guideTop = () => $(".guide", root).offsetTop - sc.offsetTop;
  const tick = (t) => {
    if (!textOn) return;
    const dt = last ? (t - last) / 1000 : 0;
    last = t;
    const textH = sc.scrollHeight - sc.clientHeight * 0.6;
    sc.scrollTop += (textH / totalWords) * (conf.wpm / 60) * dt;
    raf = requestAnimationFrame(tick);
  };
  const textPlay = (on) => {
    textOn = on;
    $("#pz").hidden = on || state() !== "rec";
    cancelAnimationFrame(raf);
    last = 0;
    if (on) raf = requestAnimationFrame(tick);
  };
  const currentLine = () => {
    const y = sc.scrollTop + guideTop() + 4;
    const ls = $$(".l", sc);
    let i = 0;
    ls.forEach((l, k) => l.offsetTop <= y && (i = k));
    return { ls, i };
  };
  const markLine = () => {
    const { ls, i } = currentLine();
    ls.forEach((l, k) => l.classList.toggle("on", k === i));
  };
  sc.addEventListener("scroll", markLine);
  markLine();

  // ---------- rekam
  const countdown = () =>
    new Promise((resolve) => {
      const c = document.createElement("div");
      c.className = "count";
      root.append(c);
      let n = 3;
      c.textContent = n;
      const h = setInterval(() => {
        n--;
        if (n > 0) c.textContent = n;
        else {
          clearInterval(h);
          c.remove();
          resolve();
        }
      }, 800);
    });
  const start = async () => {
    if (!stream && !(await startCam())) return;
    const mime = pickMime();
    if (!window.MediaRecorder) return showMsg("Browser ini belum bisa merekam video. Pakai Chrome terbaru (Android/Windows) atau Safari terbaru (iPhone).");
    setState("count");
    sc.scrollTop = 0;
    await countdown();
    chunks = [];
    try {
      rec = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: 8_000_000, audioBitsPerSecond: 128_000 });
    } catch {
      rec = new MediaRecorder(stream);
    }
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = review;
    rec.start(1000);
    t0 = performance.now();
    setState("rec");
    $("#again").disabled = false;
    $("#tm").textContent = "● 0:00";
    timer = setInterval(() => ($("#tm").textContent = `● ${clock((performance.now() - t0) / 1000)}`), 500);
    try {
      wake = await navigator.wakeLock?.request("screen");
    } catch {}
    textPlay(true);
  };
  const stop = () => {
    textPlay(false);
    clearInterval(timer);
    $("#again").disabled = true;
    if (rec && rec.state !== "inactive") rec.stop();
    wake?.release?.().catch(() => {});
    wake = null;
  };
  function review() {
    const type = rec.mimeType || chunks[0]?.type || "video/webm";
    blob = new Blob(chunks, { type });
    chunks = [];
    if (blobUrl) URL.revokeObjectURL(blobUrl);
    blobUrl = URL.createObjectURL(blob);
    const ext = /mp4/.test(type) ? "mp4" : "webm";
    const name = stampName(ext);
    const dur = (performance.now() - t0) / 1000;
    $("#pv").src = blobUrl;
    $("#dl").href = blobUrl;
    $("#dl").download = name;
    $("#rvinfo").textContent = `${clock(dur)} · ${(blob.size / 1e6).toFixed(1)} MB · ${ext.toUpperCase()}`;
    $("#rv").hidden = false;
    $("#rv").dataset.name = name;
    uploaded = false;
    setState("review");
  }
  const upload = () => {
    const name = $("#rv").dataset.name;
    $("#up").hidden = false;
    $("#acts").hidden = true;
    const x = new XMLHttpRequest();
    x.open("POST", `/api/konten/${slug}/upload?nama=${encodeURIComponent(name)}&dariBrowser=1`);
    x.upload.onprogress = (e) => {
      const p = Math.round((e.loaded / e.total) * 100);
      $("#ub").style.width = p + "%";
      $("#ut").textContent = p < 100 ? `Mengunggah… ${p}%` : "Merapikan file rekaman…";
    };
    x.onload = () => {
      if (x.status >= 300) {
        $("#acts").hidden = false;
        $("#up").hidden = true;
        return toast(JSON.parse(x.responseText || "{}").error ?? "Unggah gagal");
      }
      uploaded = true;
      toast("Rekaman masuk. Menganalisis potongan…");
      location.hash = `#/k/${slug}/potong`;
    };
    x.onerror = () => {
      $("#acts").hidden = false;
      $("#up").hidden = true;
      toast("Unggah gagal. Cek Wi-Fi ke laptop, lalu coba lagi. Rekaman masih ada; bisa juga disimpan ke perangkat dulu.");
    };
    x.send(blob);
  };

  // ---------- tombol
  $("#rb").onclick = () => (state() === "rec" ? stop() : state() === "idle" ? start() : null);
  $("#pr").onclick = () => state() === "rec" && textPlay(!textOn);
  $("#again").onclick = () => {
    const { ls, i } = currentLine();
    const top = ls[i].offsetTop - guideTop();
    // Sudah di awal kalimat → mundur satu kalimat lagi.
    const target = sc.scrollTop - top < 12 && i > 0 ? ls[i - 1].offsetTop - guideTop() : top;
    sc.scrollTo({ top: Math.max(0, target), behavior: "smooth" });
    root.classList.add("flash");
    setTimeout(() => root.classList.remove("flash"), 400);
  };
  $("#slow").onclick = () => ((conf.wpm = Math.max(60, conf.wpm - 10)), showWpm());
  $("#fast").onclick = () => ((conf.wpm = Math.min(260, conf.wpm + 10)), showWpm());
  const size = (d) => {
    conf.size = Math.max(20, Math.min(72, conf.size + d));
    sc.style.fontSize = conf.size + "px";
    persist();
  };
  $("#small").onclick = () => size(-4);
  $("#big").onclick = () => size(4);
  $("#flip").onclick = async () => {
    if (state() !== "idle") return;
    conf.facing = conf.facing === "user" ? "environment" : "user";
    persist();
    await startCam();
  };
  $("#redo").onclick = () => {
    if (!uploaded && !confirm("Rekaman ini akan dibuang. Lanjut?")) return;
    $("#rv").hidden = true;
    $("#pv").removeAttribute("src");
    sc.scrollTop = 0;
    setState("idle");
  };
  $("#use").onclick = upload;
  document.onkeydown = (e) => {
    if (!$("#rec")) return (document.onkeydown = null);
    if (e.code === "Space" && state() !== "review") (e.preventDefault(), $("#rb").click());
  };

  const guard = (e) => {
    if (state() === "rec" || (state() === "review" && !uploaded)) {
      e.preventDefault();
      e.returnValue = "";
    }
  };
  window.addEventListener("beforeunload", guard);

  leaveGuard = () =>
    !(state() === "rec" || state() === "count" || (state() === "review" && !uploaded)) ||
    confirm(state() === "rec" ? "Sedang merekam. Hentikan dan buang rekaman ini?" : "Rekaman belum diunggah dan akan hilang. Tetap keluar?");

  // Dipanggil router saat pindah halaman.
  cleanup = () => {
    if (state() === "rec") stop();
    textPlay(false);
    clearInterval(timer);
    cancelAnimationFrame(meterRaf);
    stopStream();
    audioCtx?.close().catch(() => {});
    if (blobUrl) URL.revokeObjectURL(blobUrl);
    window.removeEventListener("beforeunload", guard);
  };

  if ((sb.naskah ?? []).some((l) => /^Tulis /.test(l.teks))) toast("Naskah masih berisi kalimat contoh. Lengkapi dulu di langkah Naskah.");
  await startCam();
};
