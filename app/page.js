"use client";
import { useEffect, useState } from "react";
import { store, today, uid } from "@/lib/storage";
import { putPhoto, getPhoto, deletePhoto, photoStats, resizePhoto, sharePhoto } from "@/lib/photos";

const n = (v) => Math.round(Number(v) || 0);
const iso = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
const shift = (d, k) => { const x = new Date(d + "T12:00:00"); x.setDate(x.getDate() + k); return iso(x); };
const pretty = (d, o = { weekday: "long", month: "short", day: "numeric" }) => new Date(d + "T12:00:00").toLocaleDateString(undefined, o);
const LOW = 0.5; // a logged day under 50% of your calorie target counts as "incomplete"

function Bar({ label, value, goal, unit, color }) {
  const pct = Math.min(100, goal ? (value / goal) * 100 : 0);
  const left = goal - value;
  return (
    <div className="mb-4">
      <div className="flex justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className="text-zinc-400">{n(value)} / {n(goal)}{unit}</span>
      </div>
      <div className="h-3 rounded-full bg-zinc-800 mt-1 overflow-hidden">
        <div className={`h-full rounded-full ${left < 0 ? "bg-red-500" : color}`} style={{ width: pct + "%" }} />
      </div>
      <div className="text-xs text-zinc-500 mt-1">{left >= 0 ? `${n(left)}${unit} remaining` : `${n(-left)}${unit} over`}</div>
    </div>
  );
}

const inp = "w-full rounded-xl bg-zinc-800 px-3 py-3 text-base outline-none focus:ring-2 focus:ring-emerald-500";

function Thumb({ id }) {
  const [u, setU] = useState(null);
  useEffect(() => {
    let url;
    getPhoto(id).then((b) => { if (b) { url = URL.createObjectURL(b); setU(url); } });
    return () => url && URL.revokeObjectURL(url);
  }, [id]);
  return u ? <img src={u} alt="" className="w-11 h-11 rounded-lg object-cover mr-3" /> : null;
}

function Editor({ title, item, noName, hasPhoto, onSave, onDelete, onClose }) {
  const [photo, setPhoto] = useState(null);
  const [changed, setChanged] = useState(false);
  const [url, setUrl] = useState(null);
  useEffect(() => { if (hasPhoto && item.id) getPhoto(item.id).then((b) => b && setPhoto(b)); }, []);
  useEffect(() => {
    if (!photo) { setUrl(null); return; }
    const u = URL.createObjectURL(photo);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [photo]);
  const [f, setF] = useState({ name: item.name ?? "", calories: item.calories ?? "", protein: item.protein ?? "" });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const ok = (noName || f.name.trim()) && f.calories !== "" && f.protein !== "";
  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-end" onClick={onClose}>
      <div className="w-full max-w-md mx-auto bg-zinc-900 rounded-t-3xl p-5 pb-8 space-y-3 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <h2 className="font-semibold text-lg">{title}</h2>
        {!noName && <input className={inp} placeholder="Name (e.g. Burger)" value={f.name} onChange={set("name")} />}
        <div className="flex gap-3">
          <label className="flex-1 text-xs text-zinc-400">Calories
            <input className={inp} inputMode="decimal" value={f.calories} onChange={set("calories")} />
          </label>
          <label className="flex-1 text-xs text-zinc-400">Protein (g)
            <input className={inp} inputMode="decimal" value={f.protein} onChange={set("protein")} />
          </label>
        </div>
        {hasPhoto && (
          url ? (
            <div className="space-y-2">
              <img src={url} alt="" className="w-full h-44 object-cover rounded-xl" />
              <div className="flex gap-2 text-sm">
                <button className="flex-1 py-2 rounded-xl bg-sky-500/20 text-sky-300" onClick={() => sharePhoto(photo)}>Send to Gemini / share</button>
                <button className="px-4 py-2 rounded-xl bg-zinc-800 text-zinc-300" onClick={() => { setPhoto(null); setChanged(true); }}>Remove</button>
              </div>
            </div>
          ) : (
            <label className="block text-center py-3 rounded-xl bg-zinc-800 text-sm">
              📷 Add photo
              <input type="file" accept="image/*" className="hidden"
                onChange={async (e) => { const f = e.target.files?.[0]; if (f) { setPhoto(await resizePhoto(f)); setChanged(true); } }} />
            </label>
          )
        )}
        <div className="flex gap-3 pt-2">
          {onDelete && <button className="px-4 py-3 rounded-xl bg-red-500/20 text-red-400" onClick={onDelete}>Delete</button>}
          <button className="flex-1 py-3 rounded-xl bg-zinc-800" onClick={onClose}>Cancel</button>
          <button disabled={!ok} className="flex-1 py-3 rounded-xl bg-emerald-500 text-black font-semibold disabled:opacity-40"
            onClick={() => onSave({ name: f.name.trim(), calories: n(f.calories), protein: n(f.protein) }, changed ? { blob: photo } : null)}>Save</button>
        </div>
      </div>
    </div>
  );
}

function Chart({ days, pick, goal, color, title }) {
  const max = Math.max(goal, ...days.map(pick)) * 1.1 || 1;
  const cls = (d) => (!d.count ? "bg-zinc-800" : d.status === "low" ? "bg-amber-500/70" : color);
  return (
    <div className="rounded-2xl bg-zinc-900 p-4">
      <div className="text-sm font-medium mb-3">{title}</div>
      <div className="relative flex items-end gap-[2px] h-24">
        {days.map((d) => (
          <div key={d.date} className={`flex-1 rounded-sm ${cls(d)}`} style={{ height: d.count ? Math.max(2, (pick(d) / max) * 100) + "%" : "4%" }} />
        ))}
        <div className="absolute left-0 right-0 border-t border-dashed border-zinc-500" style={{ bottom: (goal / max) * 100 + "%" }} />
      </div>
      <div className="flex gap-[2px] mt-1">
        {days.map((d) => (
          <div key={d.date} className="flex-1 text-center text-[8px] text-zinc-500">
            {days.length <= 14 || +d.date.slice(8) % 5 === 0 ? +d.date.slice(8) : ""}
          </div>
        ))}
      </div>
      <div className="text-xs text-zinc-500 mt-2">Dashed line = goal · Amber = incomplete · Grey = not logged</div>
    </div>
  );
}

const BADGE = {
  ok: ["Logged", "text-emerald-400"],
  low: ["Incomplete", "text-amber-400"],
  missed: ["Not logged", "text-red-400"],
  today: ["Today", "text-zinc-400"],
};

export default function Home() {
  const [all, setAll] = useState([]);
  const [presets, setPresets] = useState([]);
  const [targets, setTargets] = useState({ calories: 2100, protein: 150 });
  const [ready, setReady] = useState(false);
  const [editor, setEditor] = useState(null);
  const [tab, setTab] = useState("today");
  const [date, setDate] = useState(today());
  const [range, setRange] = useState(14);
  const [pv, setPv] = useState(0);
  const [ps, setPs] = useState({ count: 0, bytes: 0 });

  const refresh = async () => setAll(await store.getAllMeals());
  useEffect(() => {
    (async () => {
      setPresets(await store.getPresets());
      setTargets(await store.getTargets());
      await refresh();
      navigator.storage?.persist?.();
      setReady(true);
    })();
  }, []);

  useEffect(() => { if (tab === "history") photoStats().then(setPs); }, [tab, pv]);

  const t = today();
  const meals = all.filter((m) => m.date === date).sort((a, b) => a.ts - b.ts);
  const eaten = meals.reduce((a, m) => ({ c: a.c + m.calories, p: a.p + m.protein }), { c: 0, p: 0 });

  const addMeal = async (m) => { await store.addMeal({ date, ...m }); await refresh(); };
  const savePresets = async (list) => { setPresets(list); await store.savePresets(list); };

  async function purge(days) {
    const cutoff = shift(t, -days);
    const ids = all.filter((m) => m.date < cutoff).map((m) => m.id);
    if (!confirm(`Delete photos from meals older than ${days} days? The calories and protein stay.`)) return;
    for (const id of ids) await deletePhoto(id);
    setPv((x) => x + 1);
  }

  async function onEditorSave(v, pc) {
    const { kind, item } = editor;
    if (kind === "newmeal") await addMeal({ id: item.id, ...v });
    else if (kind === "meal") { await store.updateMeal(item.id, v); await refresh(); }
    else if (kind === "preset") await savePresets(presets.map((p) => (p.id === item.id ? { ...p, ...v } : p)));
    else if (kind === "newpreset") await savePresets([...presets, { id: uid(), ...v }]);
    if (pc && (kind === "newmeal" || kind === "meal")) {
      if (pc.blob) await putPhoto(item.id, pc.blob); else await deletePhoto(item.id);
      setPv((x) => x + 1);
    }
    if (kind === "targets") { const nt = { calories: v.calories, protein: v.protein }; setTargets(nt); await store.saveTargets(nt); }
    setEditor(null);
  }
  async function onEditorDelete() {
    const { kind, item } = editor;
    if (kind === "meal") { await store.deleteMeal(item.id); await deletePhoto(item.id); await refresh(); setPv((x) => x + 1); }
    else if (kind === "preset") await savePresets(presets.filter((p) => p.id !== item.id));
    setEditor(null);
  }

  async function exportFile(kind) {
    const rows = [...all].sort((a, b) => a.ts - b.ts);
    let content, type, name;
    if (kind === "csv") {
      const esc = (s) => `"${String(s).replace(/"/g, '""')}"`;
      content = "date,name,calories,protein\n" + rows.map((m) => [m.date, esc(m.name), m.calories, m.protein].join(",")).join("\n");
      type = "text/csv"; name = "fuel-data.csv";
    } else {
      content = JSON.stringify({ targets, presets, meals: rows }, null, 2);
      type = "application/json"; name = "fuel-backup.json";
    }
    const file = new File([content], name, { type });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); } catch {}
      return;
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(file); a.download = name; a.click();
  }

  const days = Array.from({ length: range }, (_, i) => shift(t, i - range + 1)).map((d) => {
    const ms = all.filter((m) => m.date === d);
    const c = ms.reduce((s, m) => s + m.calories, 0);
    const p = ms.reduce((s, m) => s + m.protein, 0);
    const status = !ms.length ? (d === t ? "today" : "missed") : c < targets.calories * LOW && d !== t ? "low" : "ok";
    return { date: d, c, p, count: ms.length, status };
  });
  const okDays = days.filter((d) => d.status === "ok" && d.date !== t);
  const avg = (k) => (okDays.length ? n(okDays.reduce((s, d) => s + d[k], 0) / okDays.length) : "—");
  const missed = days.filter((d) => d.status === "missed").length;
  const low = days.filter((d) => d.status === "low").length;
  const hitP = okDays.filter((d) => d.p >= targets.protein).length;
  const underCal = okDays.filter((d) => d.c <= targets.calories).length;

  const titles = { newmeal: "Add meal", meal: "Edit meal", preset: "Edit preset", newpreset: "New preset", targets: "Daily targets" };
  if (!ready) return null;

  return (
    <main className="max-w-md mx-auto p-4 pb-28 space-y-6">
      {tab === "today" && (
        <>
          <div className="flex items-center justify-between">
            <button className="px-4 py-2 text-2xl text-zinc-400" onClick={() => setDate(shift(date, -1))}>‹</button>
            <div className="text-center">
              <div className="font-bold text-lg">{date === t ? "Today" : pretty(date, { weekday: "long" })}</div>
              <div className="text-sm text-zinc-400">{pretty(date, { month: "long", day: "numeric", year: "numeric" })}</div>
            </div>
            <button disabled={date >= t} className="px-4 py-2 text-2xl text-zinc-400 disabled:opacity-20" onClick={() => setDate(shift(date, 1))}>›</button>
          </div>
          {date !== t && <button className="w-full text-sm text-emerald-400" onClick={() => setDate(t)}>Back to today</button>}

          <section className="rounded-2xl bg-zinc-900 p-4">
            <div className="flex justify-between items-center mb-3">
              <h1 className="text-lg font-semibold">Progress</h1>
              <button className="text-sm text-emerald-400" onClick={() => setEditor({ kind: "targets", item: targets })}>Edit targets</button>
            </div>
            <Bar label="Calories" value={eaten.c} goal={targets.calories} unit=" kcal" color="bg-emerald-500" />
            <Bar label="Protein" value={eaten.p} goal={targets.protein} unit="g" color="bg-sky-500" />
          </section>

          <button className="w-full py-3 rounded-xl bg-emerald-500 text-black font-semibold" onClick={() => setEditor({ kind: "newmeal", item: { id: uid() } })}>
            + Add meal
          </button>

          <section>
            <div className="flex justify-between items-center mb-2">
              <h2 className="font-semibold">Quick add</h2>
              <button className="text-sm text-emerald-400" onClick={() => setEditor({ kind: "newpreset", item: {} })}>+ New preset</button>
            </div>
            <div className="flex flex-wrap gap-2">
              {presets.map((p) => (
                <div key={p.id} className="flex rounded-xl bg-zinc-900 overflow-hidden">
                  <button className="px-3 py-2 text-left active:bg-zinc-800" onClick={() => addMeal({ name: p.name, calories: p.calories, protein: p.protein })}>
                    <div className="text-sm">{p.name}</div>
                    <div className="text-xs text-zinc-500">{p.calories} kcal · {p.protein}g</div>
                  </button>
                  <button className="px-3 text-zinc-500 border-l border-zinc-800" onClick={() => setEditor({ kind: "preset", item: p })}>✎</button>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h2 className="font-semibold mb-2">Meals</h2>
            {meals.length === 0 && <p className="text-sm text-zinc-500">Nothing logged for this day.</p>}
            <ul className="space-y-2">
              {meals.map((m) => (
                <li key={m.id} className="flex justify-between items-center rounded-xl bg-zinc-900 px-4 py-3">
                  <Thumb key={m.id + "-" + pv} id={m.id} />
                  <div className="flex-1">
                    <div>{m.name}</div>
                    <div className="text-xs text-zinc-500">{m.calories} kcal · {m.protein}g protein</div>
                  </div>
                  <button className="text-zinc-400 px-2 py-1" onClick={() => setEditor({ kind: "meal", item: m })}>Edit</button>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      {tab === "history" && (
        <>
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-bold">History</h1>
            <div className="flex gap-1 text-sm">
              {[7, 14, 30].map((r) => (
                <button key={r} onClick={() => setRange(r)} className={`px-3 py-1 rounded-full ${range === r ? "bg-emerald-500 text-black" : "bg-zinc-900 text-zinc-400"}`}>{r}d</button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {[
              ["Avg calories", avg("c") + (okDays.length ? " kcal" : ""), `goal ${targets.calories}`],
              ["Avg protein", avg("p") + (okDays.length ? "g" : ""), `goal ${targets.protein}g`],
              ["Protein goal hit", `${hitP}/${okDays.length}`, "complete days"],
              ["At/under calories", `${underCal}/${okDays.length}`, "complete days"],
              ["Not logged", missed, `of last ${range} days`],
              ["Incomplete", low, `under ${LOW * 100}% of target`],
            ].map(([a, b, c]) => (
              <div key={a} className="rounded-2xl bg-zinc-900 p-3">
                <div className="text-xs text-zinc-400">{a}</div>
                <div className="text-xl font-semibold">{b}</div>
                <div className="text-xs text-zinc-500">{c}</div>
              </div>
            ))}
          </div>

          <Chart days={days} pick={(d) => d.c} goal={targets.calories} color="bg-emerald-500" title="Calories per day" />
          <Chart days={days} pick={(d) => d.p} goal={targets.protein} color="bg-sky-500" title="Protein per day (g)" />

          <section>
            <h2 className="font-semibold mb-2">Days <span className="text-xs text-zinc-500 font-normal">tap a day to open or fix it</span></h2>
            <ul className="space-y-2">
              {[...days].reverse().map((d) => (
                <li key={d.date}>
                  <button className="w-full flex justify-between items-center rounded-xl bg-zinc-900 px-4 py-3 text-left" onClick={() => { setDate(d.date); setTab("today"); }}>
                    <div>
                      <div className="text-sm">{pretty(d.date, { weekday: "short", month: "short", day: "numeric" })}</div>
                      <div className="text-xs text-zinc-500">{d.count ? `${d.c} kcal · ${d.p}g protein` : "No meals"}</div>
                    </div>
                    <span className={`text-xs ${BADGE[d.status][1]}`}>{BADGE[d.status][0]}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-2xl bg-zinc-900 p-4 space-y-3">
            <h2 className="font-semibold">Photo storage</h2>
            <p className="text-sm text-zinc-400">{ps.count} photos · {(ps.bytes / 1048576).toFixed(1)} MB</p>
            <div className="flex gap-3">
              <button className="flex-1 py-3 rounded-xl bg-zinc-800 text-sm" onClick={() => purge(30)}>Delete photos &gt; 30 days</button>
              <button className="flex-1 py-3 rounded-xl bg-zinc-800 text-sm" onClick={() => purge(90)}>Delete photos &gt; 90 days</button>
            </div>
          </section>

          <section className="rounded-2xl bg-zinc-900 p-4 space-y-3">
            <h2 className="font-semibold">Export</h2>
            <div className="flex gap-3">
              <button className="flex-1 py-3 rounded-xl bg-zinc-800" onClick={() => exportFile("csv")}>CSV (all days)</button>
              <button className="flex-1 py-3 rounded-xl bg-zinc-800" onClick={() => exportFile("json")}>Backup (JSON)</button>
            </div>
            <p className="text-xs text-zinc-500">On iPhone, choose "Save to Files" in the share sheet. Exports do not include photos.</p>
          </section>
        </>
      )}

      <nav className="fixed bottom-0 inset-x-0 bg-zinc-950 border-t border-zinc-800 flex" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        {[["today", "Today"], ["history", "History"]].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`flex-1 py-4 text-sm ${tab === k ? "text-emerald-400 font-semibold" : "text-zinc-500"}`}>{l}</button>
        ))}
      </nav>

      {editor && (
        <Editor
          key={editor.kind + (editor.item.id || "")}
          title={titles[editor.kind]}
          item={editor.item}
          noName={editor.kind === "targets"}
          hasPhoto={editor.kind === "newmeal" || editor.kind === "meal"}
          onSave={onEditorSave}
          onDelete={["meal", "preset"].includes(editor.kind) ? onEditorDelete : null}
          onClose={() => setEditor(null)}
        />
      )}
    </main>
  );
}
