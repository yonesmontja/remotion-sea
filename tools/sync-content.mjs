// Sinkronkan konten ⇄ Remotion Studio (lihat tools/studio-sync.mjs).
// Dijalankan otomatis oleh `npm run dev`, `npm run render`, dan `npm run new`.
import { sync } from "./studio-sync.mjs";

const { slugs, changed } = sync();
console.log(`sync-content: ${slugs.length} konten (${slugs.join(", ")})${changed.length ? ` · dari Studio: ${changed.join(", ")}` : ""}`);
