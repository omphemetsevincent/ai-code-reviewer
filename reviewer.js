import { GoogleGenAI, Type } from '@google/genai';
import fs from 'fs';
import 'dotenv/config';

// Initialize the SDK (automatically picks up GEMINI_API_KEY from .env)
const ai = new GoogleGenAI();

async function reviewCode(filePath) {
  if (!fs.existsSync(filePath)) {
    console.error(`❌ Error: File not found at "${filePath}"`);
    process.exit(1);
  }

  const codeContent = fs.readFileSync(filePath, 'utf-8');
  console.log(`🔍 Analyzing ${filePath} for errors...\n`);

  const prompt = `
    You are a strict senior software engineer performing an automated code review.
    Analyze the following code for syntax errors, logical bugs, security vulnerabilities, and bad practices.
    Be precise with line numbers.

    Code to review:
    \`\`\`
    ${codeContent}
    \`\`\`
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-lite',
      contents: prompt,
      config: {
        // Force the AI to return strict JSON matching this schema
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
    displayReport(report);

  } catch (error) {
    console.error("Failed to analyze code:", error.message);
  }
}

function displayReport(report) {
  console.log(`📋 Summary: ${report.summary}\n`);

  if (!report.hasErrors || report.issues.length === 0) {
    console.log("✅ No issues found! Your code looks clean.");
    return;
  }

  report.issues.forEach((issue, index) => {
    console.log(`${index + 1}. [${issue.severity.toUpperCase()}] Line ${issue.line}:`);
    console.log(`   ❌ Problem: ${issue.problem}`);
    console.log(`   💡 Fix:     ${issue.suggestedFix}\n`);
  });
}

// Get the target file path from the command line argument
const targetFile = process.argv[2];
if (!targetFile) {
  console.log("Usage: node reviewer.js <path-to-your-code-file>");
  process.exit(1);
}

reviewCode(targetFile);
