import express from 'express';
import { GoogleGenAI, Type } from '@google/genai';
import 'dotenv/config';

const app = express();
const port = process.env.PORT || 3000;
const ai = new GoogleGenAI();

// Middleware to parse JSON requests and serve static HTML files
app.use(express.json());
app.use(express.static('public'));

app.post('/api/review', async (req, res) => {
  const { code } = req.body;

  if (!code || code.trim() === '') {
    return res.status(400).json({ error: 'Please provide some code to review.' });
  }

  const prompt = `
    You are a strict senior software engineer performing an automated code review.
    Analyze the following code for syntax errors, logical bugs, security vulnerabilities, and bad practices.
    Be precise with line numbers.

    Code to review:
    \`\`\`
    ${code}
    \`\`\`
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            hasErrors: { type: Type.BOOLEAN },
            summary: { type: Type.STRING },
            issues: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  line: { type: Type.INTEGER },
                  severity: { type: Type.STRING, description: "Critical, Warning, or Style" },
                  problem: { type: Type.STRING },
                  suggestedFix: { type: Type.STRING }
                },
                required: ["line", "severity", "problem", "suggestedFix"]
              }
            }
          },
          required: ["hasErrors", "summary", "issues"]
        }
      }
    });

    const report = JSON.parse(response.text);
    res.json(report);

  } catch (error) {
    console.error('API Error:', error);
    res.status(500).json({ error: 'Failed to analyze code. Check your API key or try again.' });
  }
});

app.listen(port, () => {
  console.log(`🚀 AI Code Reviewer running at http://localhost:${port}`);
});
