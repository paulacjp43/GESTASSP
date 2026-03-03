import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import path from "path";

// Load .env.local manually since this is a standalone node script
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

const apiKey = process.env.VITE_GEMINI_API_KEY;

if (!apiKey) {
    console.error("❌ ERROR: VITE_GEMINI_API_KEY not found in .env.local");
    process.exit(1);
}

console.log(`✅ Loaded API Key ending in: ${apiKey.slice(-4)}`);

const run = async () => {
    const models = ["gemini-1.5-flash", "gemini-1.5-flash-latest", "gemini-1.5-pro", "gemini-1.0-pro", "gemini-pro", "gemini-2.0-flash"];

    for (const model of models) {
        try {
            console.log(`Testing model: ${model}...`);
            const ai = new GoogleGenAI({ apiKey });
            const response = await ai.models.generateContent({
                model: model,
                contents: [{ parts: [{ text: "Hello" }] }]
            });
            console.log(`✅ SUCCESS: ${model}`);
            console.log(response.response.text());
            return; // Found a working one
        } catch (error) {
            console.log(`❌ FAILED: ${model} - ${error.status || error.message}`);
        }
    }
    console.log("❌ All models failed.");
};

run();
