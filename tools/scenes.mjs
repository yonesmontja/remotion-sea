// Susun adegan otomatis dari naskah: tiap kalimat → satu adegan, layout dipilih dari fungsi kalimat (beat).
// Hasilnya titik awal; visual bisa dirapikan kemudian di Studio.
const norm = (s) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "");

const layoutFor = (beat, i, n) => {
  const b = (beat ?? "").toLowerCase();
  if (/cta|ajakan|penutup|tutup/.test(b) || (i === n - 1 && n > 2 && !/payoff|hasil/.test(b))) return "cta";
  if (i === 0 || /hook|pembuka/.test(b)) return "face";
  if (/masalah|problem|salah|mitos/.test(b)) return "title";
  if (/isi|poin|tips|langkah|solusi|cara|list|daftar/.test(b)) return "split";
  return "face";
};

const SHOT = {
  face: ["MCU tatap kamera", "Wajah penuh + teks per kata"],
  split: ["Layar terbagi: atas grafis, bawah wajah", "Judul poin di atas, wajah di bawah"],
  title: ["Grafis penuh (suara saja)", "Judul besar di atas grid"],
  cta: ["Grafis + tombol (suara saja)", "Ajakan + tombol berdenyut"],
};

const short = (teks, n = 6) => {
  const w = teks.replace(/[.!?…]+$/, "").split(/\s+/);
  return w.length > n ? w.slice(0, n).join(" ") + "…" : w.join(" ");
};

export const autoScenes = (sb) => {
  const lines = (sb.naskah ?? []).filter((l) => l.teks?.trim());
  const seen = new Map();
  const anchors = lines.map((l) => {
    const words = l.teks.split(/\s+/).filter(Boolean);
    const first = words[0];
    const k = (seen.get(norm(first)) ?? 0) + 1;
    for (const w of words) seen.set(norm(w), (seen.get(norm(w)) ?? 0) + 1);
    return `@${first.replace(/[^\p{L}\p{N}-]/gu, "")}${k > 1 ? `#${k}` : ""}`;
  });
  const scenes = [];
  lines.forEach((l, i) => {
    const layout = layoutFor(l.beat, i, lines.length);
    const prev = scenes[scenes.length - 1];
    if (prev && prev.layout === layout && layout === "face") {
      prev.beat += ` + ${l.beat ?? ""}`.trimEnd();
      return; // gabungkan kalimat wajah berurutan jadi satu adegan
    }
    const sc = { id: `S${scenes.length + 1}`, start: anchors[i], layout, beat: l.beat ?? "", shot: SHOT[layout][0], visual: SHOT[layout][1], notes: l.arahan ?? "" };
    if (layout === "title" || layout === "split") sc.title = short(l.teks);
    if (layout === "cta") Object.assign(sc, { title: short(l.teks, 5), subtitle: sb.post?.cta ?? "Simpan & ikuti" });
    scenes.push(sc);
  });
  return scenes;
};
