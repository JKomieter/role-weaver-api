import { GoogleGenAI } from "@google/genai";
import envConfig from "./envConfig";

const ai = new GoogleGenAI({ apiKey: envConfig.geminiApiKey });

export default ai;