import OpenAI from "openai";

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export async function extractFieldsFromTranscript(
  transcript: string,
  fields: { name: string; description: string }[],
): Promise<Record<string, unknown> | null> {
  if (
    !transcript ||
    transcript.trim().length < 50
  ) {
    return null;
  }

  try {
    const properties: Record<string, { type: "string"; description: string }> = {};
    const required: string[] = [];

    // 1. Define mandatory performance metrics
    const performanceMetrics = [
      { key: "agent_tone", desc: "Rate the agent's tone from 1-10 (Friendly, professional vs rude, robotic)." },
      { key: "script_adherence", desc: "Rate how well the agent followed the script/guidelines from 1-10." },
      { key: "cross_sell", desc: "Rate the agent's attempt to cross-sell or offer additional value from 1-10." },
      { key: "faq_accuracy", desc: "Rate the accuracy of the agent's answers to user questions from 1-10." }
    ];

    performanceMetrics.forEach(m => {
      properties[m.key] = { type: "string", description: m.desc };
      required.push(m.key);
    });

    // 2. Add user-defined fields
    fields.forEach((field) => {
      const key = field.name.replace(/[^a-zA-Z0-9]/g, "_").toLowerCase();
      if (!properties[key]) { 
        properties[key] = { type: "string", description: field.description };
        required.push(key);
      }
    });

    const schema = {
      type: "object",
      properties,
      required,
      additionalProperties: false,
    };

    const sanitized = transcript.trim().slice(0, 12000);

    const messages: any[] = [
      {
        role: "system",
        content: `You are an expert data extraction AI. Read the transcript and extract the requested fields.

For these PERFORMANCE METRICS, provide an integer string between "1" and "10":
- agent_tone
- script_adherence
- cross_sell
- faq_accuracy

For all other fields, extract concise strings. If missing, output "Not mentioned".`,
      },
      {
        role: "user",
        content: `--- TRANSCRIPT START ---\n${sanitized}\n--- TRANSCRIPT END ---`,
      },
    ];

    const response = await client.chat.completions.create({
      model: "gpt-4o",
      max_tokens: 1000,
      response_format: {
        type: "json_schema",
        json_schema: { name: "field_extraction", strict: true, schema },
      },
      messages,
    });

    const raw = response.choices[0].message.content ?? "";
    const parsed = JSON.parse(raw);

    // Map everything to a single record without duplicates
    const extractedFields: Record<string, unknown> = {};
    
    // 1. Keep performance metrics with their internal keys
    performanceMetrics.forEach(m => {
      extractedFields[m.key] = parsed[m.key];
    });

    // 2. Map user-defined fields ONLY using their original names
    fields.forEach((field) => {
      const key = field.name.replace(/[^a-zA-Z0-9]/g, "_").toLowerCase();
      extractedFields[field.name] = parsed[key];
    });

    return extractedFields;
  } catch (err) {
    console.error("[extractFieldsFromTranscript] Error:", err);
    return null;
  }
}
