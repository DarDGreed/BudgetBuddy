import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY as string,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

export const geminiService = {
  async getBudgetTips(expenses: any[], budget: number) {
    const prompt = `
      I have a monthly budget of $${budget}. 
      Here are my recent expenses: ${JSON.stringify(expenses)}.
      Please provide 3 concise and actionable budgeting tips based on my spending habits. 
      Format the response as a JSON array of strings.
    `;

    try {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
        }
      });
      
      const tips = JSON.parse(response.text || "[]");
      return Array.isArray(tips) ? tips : [];
    } catch (error) {
      console.error("Gemini Error:", error);
      return ["Keep tracking your expenses to see patterns.", "Setting small savings goals can help.", "Review your subscriptions regularly."];
    }
  }
};
