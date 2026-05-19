import { GoogleGenAI, Type } from "@google/genai";

const apiKey = process.env.GEMINI_API_KEY || '';
const ai = new GoogleGenAI({ apiKey });

export interface EnhancedStoryData {
  description: string;
  acceptanceCriteria: string[];
  technicalPath: string;
  suggestedPriorityScore: number;
  suggestedEffort: number;
}

export const enhanceStoryWithAI = async (title: string, epicName: string): Promise<EnhancedStoryData> => {
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY not found in environment");
  }

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `You are an expert Agile Product Owner and Tech Lead. 
      Analyze the user story title: "${title}" which belongs to the Epic: "${epicName}".
      Provide a detailed user story description, a list of acceptance criteria, a brief technical implementation path, a suggested priority score (1-100 based on business value), and estimated effort (Fibonacci story points: 1, 2, 3, 5, 8, 13).`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            description: { type: Type.STRING },
            acceptanceCriteria: {
              type: Type.ARRAY,
              items: { type: Type.STRING }
            },
            technicalPath: { type: Type.STRING },
            suggestedPriorityScore: { type: Type.INTEGER },
            suggestedEffort: { type: Type.INTEGER }
          },
          required: ["description", "acceptanceCriteria", "technicalPath", "suggestedPriorityScore", "suggestedEffort"]
        }
      }
    });

    const text = response.text;
    if (!text) throw new Error("No response from AI");
    
    return JSON.parse(text) as EnhancedStoryData;
  } catch (error) {
    console.error("Error enhancing story:", error);
    throw error;
  }
};
