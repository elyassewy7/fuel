"use client";
import { useEffect, useState } from "react";
import { store, today, uid } from "@/lib/storage";

const n = (v) => Math.round(Number(v) || 0);

function resize(file) {
  return new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => {
      const s = Math.min(1, 1024 / Math.max(im.width, im.height));
      const c = document.createElement("canvas");
      c.width = im.width * s;
      c.height = im.height * s;
      c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(im.src);
      res(c.toDataURL("image/jpeg", 0.8).split(",")[1]);
    };
    im.onerror = rej;
    im.src = URL.createObjectURL(file);
  });
}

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
      <div className="text-xs text-zinc-500 mt-1">
        {left >= 0 ? `${n(left)}${unit} remaining` : `${n(-left)}${unit} over`}
      </div>
    </div>
  );
}

const inp = "w-full rounded-xl bg-zinc-800 px-3 py-3 text-base outline-none focus:ring-2 focus:ring-emerald-500";

function Editor({ title, item, noName, onSave, onDelete, onClose }) {
  const [f, setF] = useState({ name: item.name ?? "", calories: item.calories ?? "", protein: item.protein ?? "" });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const ok = (noName || f.name.trim()) && f.calories !== "" && f.protein !== "";
  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-end" onClick={onClose}>
      <div className="w-full max-w-md mx-auto bg-zinc-900 rounded-t-3xl p-5 pb-8 space-y-3" onClick={(e) => e.stopPropagation()}>
        <h2 className="font-semibold text-lg">{title}</h2>
        {!noName && <input className={inp} placeholder="Name" value={f.name} onChange={set("name")} />}
        <div className="flex gap-3">
          <label className="flex-1 text-xs text-zinc-400">Calories
            <input className={inp} inputMode="decimal" value={f.calories} onChange={set("calories")} />
          </label>
          <label className="flex-1 text-xs text-zinc-400">Protein (g)
            <input className={inp} inputMode="decimal" value={f.protein} onChange={set("protein")} />
          </label>
        </div>
        <div className="flex gap-3 pt-2">
          {onDelete && (
            <button className="px-4 py-3 rounded-xl bg-red-500/20 text-red-400" onClick={onDelete}>Delete</button>
          )}
          <button className="flex-1 py-3 rounded-xl bg-zinc-800" onClick={onClose}>Cancel</button>
          <button
            disabled={!ok}
            className="flex-1 py-3 rounded-xl bg-emerald-500 text-black font-semibold disabled:opacity-40"
            onClick={() => onSave({ name: f.name.trim(), calories: n(f.calories), protein: n(f.protein) })}
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Home() {
  const [meals, setMeals] = useState([]);
  const [presets, setPresets] = useState([]);
  const [targets, setTargets] = useState({ calories: 2100, protein: 150 });
  const [ready, setReady] = useState(false);
  const [editor, setEditor] = useState(null);
  const [text, setText] = useState("");
  const [img, setImg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function refresh() {
    setMeals(await store.getMeals(today()));
  }
  useEffect(() => {
    (async () => {
      setPresets(await store.getPresets());
      setTargets(await store.getTargets());
      await refresh();
      setReady(true);
    })();
  }, []);

  const eaten = meals.reduce((a, m) => ({ c: a.c + m.calories, p: a.p + m.protein }), { c: 0, p: 0 });

  async function addMeal(m) {
    await store.addMeal({ date: today(), ...m });
    await refresh();
  }
  async function savePresets(list) {
    setPresets(list);
    await store.savePresets(list);
  }

  async function analyze() {
    setBusy(true);
    setErr("");
    try {
      const r = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, image: img }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Something went wrong");
      setEditor({ kind: "ai", item: d });
    } catch (e) {
      setErr(e.message);
    }
    setBusy(false);
  }

  async function onEditorSave(v) {
    const { kind, item } = editor;
    if (kind === "ai") {
      await addMeal(v);
      setText("");
      setImg(null);
    } else if (kind === "meal") {
      await store.updateMeal(item.id, v);
      await refresh();
    } else if (kind === "preset") {
      await savePresets(presets.map((p) => (p.id === item.id ? { ...p, ...v } : p)));
    } else if (kind === "newpreset") {
      await savePresets([...presets, { id: uid(), ...v }]);
    } else if (kind === "targets") {
      const t = { calories: v.calories, protein: v.protein };
      setTargets(t);
      await store.saveTargets(t);
    }
    setEditor(null);
  }

  async function onEditorDelete() {
    const { kind, item } = editor;
    if (kind === "meal") {
      await store.deleteMeal(item.id);
      await refresh();
    } else if (kind === "preset") {
      await savePresets(presets.filter((p) => p.id !== item.id));
    }
    setEditor(null);
  }

  const titles = { ai: "Confirm AI estimate", meal: "Edit meal", preset: "Edit preset", newpreset: "New preset", targets: "Daily targets" };

  if (!ready) return null;

  return (
    <main className="max-w-md mx-auto p-4 pb-24 space-y-6">
      <section className="rounded-2xl bg-zinc-900 p-4">
        <div className="flex justify-between items-center mb-3">
          <h1 className="text-xl font-bold">Today</h1>
          <button className="text-sm text-emerald-400" onClick={() => setEditor({ kind: "targets", item: targets })}>
            Edit targets
          </button>
        </div>
        <Bar label="Calories" value={eaten.c} goal={targets.calories} unit=" kcal" color="bg-emerald-500" />
        <Bar label="Protein" value={eaten.p} goal={targets.protein} unit="g" color="bg-sky-500" />
      </section>

      <section className="rounded-2xl bg-zinc-900 p-4 space-y-3">
        <h2 className="font-semibold">Log with AI</h2>
        <textarea
          className={inp + " h-20 resize-none"}
          placeholder="e.g. 3 eggs and toast"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <div className="flex gap-3 items-center">
          <label className="flex-1 text-center py-3 rounded-xl bg-zinc-800 text-sm">
            {img ? "Photo added ✓" : "📷 Photo"}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (file) setImg(await resize(file));
              }}
            />
          </label>
          {img && (
            <button className="text-sm text-zinc-400" onClick={() => setImg(null)}>Remove</button>
          )}
          <button
            disabled={busy || (!text.trim() && !img)}
            onClick={analyze}
            className="flex-1 py-3 rounded-xl bg-emerald-500 text-black font-semibold disabled:opacity-40"
          >
            {busy ? "Analyzing…" : "Analyze"}
          </button>
        </div>
        {err && <p className="text-sm text-red-400">{err}</p>}
      </section>

      <section>
        <div className="flex justify-between items-center mb-2">
          <h2 className="font-semibold">Quick add</h2>
          <button className="text-sm text-emerald-400" onClick={() => setEditor({ kind: "newpreset", item: {} })}>
            + New preset
          </button>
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
        <h2 className="font-semibold mb-2">Today's meals</h2>
        {meals.length === 0 && <p className="text-sm text-zinc-500">Nothing logged yet.</p>}
        <ul className="space-y-2">
          {meals.map((m) => (
            <li key={m.id} className="flex justify-between items-center rounded-xl bg-zinc-900 px-4 py-3">
              <div>
                <div>{m.name}</div>
                <div className="text-xs text-zinc-500">{m.calories} kcal · {m.protein}g protein</div>
              </div>
              <button className="text-zinc-400 px-2 py-1" onClick={() => setEditor({ kind: "meal", item: m })}>Edit</button>
            </li>
          ))}
        </ul>
      </section>

      {editor && (
        <Editor
          key={editor.kind + (editor.item.id || "")}
          title={titles[editor.kind]}
          item={editor.item}
          noName={editor.kind === "targets"}
          onSave={onEditorSave}
          onDelete={["meal", "preset"].includes(editor.kind) ? onEditorDelete : null}
          onClose={() => setEditor(null)}
        />
      )}
    </main>
  );
}
