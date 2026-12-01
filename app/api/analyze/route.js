import { GoogleGenAI, Type } from "@google/genai";

export const maxDuration = 60;

const MODELS = ["gemini-3.8-flash", "gemini-flash-latest", "gemini-3.8-flash"];

export async function POST(req) {
  try {
    const { text, image } = await req.json();
    if (!text && !image) return Response.json({ error: "Add a photo or description." }, { status: 400 });
    if (!process.env.GEMINI_API_KEY) return Response.json({ error: "GEMINI_API_KEY is not set." }, { status: 500 });

    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const parts = [];
    if (image) parts.push({ inlineData: { mimeType: "image/jpeg", data: image } });
    parts.push({
      text:
        "Estimate the total calories (kcal) and protein (grams) for this meal. Give a short food name. " +
        "Assume a typical single serving if unclear." +
        (text ? ` Description: ${text}` : ""),
    });

    const config = {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          calories: { type: Type.NUMBER },
          protein: { type: Type.NUMBER },
        },
        required: ["name", "calories", "protein"],
      },
    };

    let lastErr;
    for (const model of MODELS) {
      try {
        const call = ai.models.generateContent({ model, contents: [{ role: "user", parts }], config });
        const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error("Gemini took too long")), 15000));
        const res = await Promise.race([call, timeout]);
        const d = JSON.parse(res.text);
        return Response.json({ name: d.name, calories: Math.round(d.calories), protein: Math.round(d.protein) });
      } catch (e) {
        lastErr = e;
        await new Promise((r) => setTimeout(r, 1500));
      }
    }
    throw lastErr;
  } catch (e) {
    return Response.json({ error: "AI error: " + String(e?.message || e).slice(0, 200) }, { status: 500 });
  }
}
