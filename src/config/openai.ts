import OpenAI from "openai";
import envConfig from "./envConfig";
export const openai = new OpenAI({ apiKey: envConfig.openaiKey });

