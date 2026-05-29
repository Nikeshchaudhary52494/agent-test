import OpenAI from "openai";

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export async function extractAdvancedDataFromTranscript(
  transcript: string,
  schema: any,
): Promise<Record<string, unknown> | null> {
  if (!transcript || transcript.trim().length < 50 || !schema) {
    return null;
  }

  try {
    const sanitized = transcript.trim().slice(0, 12000);

    const messages: any[] = [
      {
        role: "system",
        content: `You are an expert data extraction AI. Read the transcript provided between --- TRANSCRIPT START --- and --- TRANSCRIPT END ---.
Extract the detailed information exactly matching the required JSON schema. 
Be highly accurate. If a specific data point is missing or unclear, use the appropriate null, "unclear", or "unknown" value as permitted by the schema.`,
      },
      {
        role: "user",
        content: `--- TRANSCRIPT START ---\n${sanitized}\n--- TRANSCRIPT END ---`,
      },
    ];

    const response = await client.chat.completions.create({
      model: "gpt-4o",
      max_tokens: 2000,
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "advanced_extraction",
          strict: true,
          schema: schema,
        },
      },
      messages,
    });


    const raw = response.choices[0].message.content ?? "";
    return JSON.parse(raw);
  } catch (err) {
    console.error("[extractAdvancedDataFromTranscript] Error:", err);
    return null;
  }
}
