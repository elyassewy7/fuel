// All data access lives here. In Phase 2 we replace the bodies with Supabase calls;
// the rest of the app won't change.
const KEYS = { meals: "fuel_meals", presets: "fuel_presets", targets: "fuel_targets" };

const DEFAULTS = {
  targets: { calories: 2100, protein: 150 },
  presets: [
    { id: "p1", name: "Protein shake", calories: 160, protein: 30 },
    { id: "p2", name: "3 eggs", calories: 215, protein: 19 },
    { id: "p3", name: "Chicken & rice", calories: 600, protein: 45 },
  ],
};

const read = (k, d) => {
  try {
    const v = localStorage.getItem(KEYS[k]);
    return v ? JSON.parse(v) : d;
  } catch {
    return d;
  }
};
const write = (k, v) => localStorage.setItem(KEYS[k], JSON.stringify(v));

export const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export const store = {
  async getAllMeals() { return read("meals", []);
     },
  async getMeals(date) {
    return read("meals", []).filter((m) => m.date === date);
  },
  async addMeal(m) {
    write("meals", [...read("meals", []), { id: uid(), ts: Date.now(), ...m }]);
  },
  async updateMeal(id, patch) {
    write("meals", read("meals", []).map((m) => (m.id === id ? { ...m, ...patch } : m)));
  },
  async deleteMeal(id) {
    write("meals", read("meals", []).filter((m) => m.id !== id));
  },
  async getPresets() {
    return read("presets", DEFAULTS.presets);
  },
  async savePresets(list) {
    write("presets", list);
  },
  async getTargets() {
    return read("targets", DEFAULTS.targets);
  },
  async saveTargets(t) {
    write("targets", t);
  },
};
