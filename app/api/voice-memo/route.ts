import { NextResponse } from "next/server";

export const runtime = "nodejs";

type SummaryPayload = {
  title: string;
  summary: string;
  highlights: string[];
  actionItems: string[];
};

const OPENAI_API_BASE = "https://api.openai.com/v1";

async function parseError(response: Response) {
  try {
    const payload = (await response.json()) as {
      error?: { message?: string };
    };

    return payload.error?.message ?? "OpenAI request failed.";
  } catch {
    return "OpenAI request failed.";
  }
}

export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "Missing OPENAI_API_KEY. Add it to your environment before using voice memos.",
      },
      { status: 500 },
    );
  }

  const incoming = await request.formData();
  const file = incoming.get("file");

  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Attach an audio file to generate a voice memo." },
      { status: 400 },
    );
  }

  const transcriptionForm = new FormData();
  transcriptionForm.append("file", file);
  transcriptionForm.append("model", "gpt-4o-mini-transcribe");

  const transcriptionResponse = await fetch(
    `${OPENAI_API_BASE}/audio/transcriptions`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: transcriptionForm,
    },
  );

  if (!transcriptionResponse.ok) {
    return NextResponse.json(
      { error: await parseError(transcriptionResponse) },
      { status: transcriptionResponse.status },
    );
  }

  const transcriptionPayload = (await transcriptionResponse.json()) as {
    text?: string;
  };
  const transcript = transcriptionPayload.text?.trim();

  if (!transcript) {
    return NextResponse.json(
      { error: "The transcription came back empty." },
      { status: 502 },
    );
  }

  const summaryResponse = await fetch(`${OPENAI_API_BASE}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "You summarize voice memo transcripts for a notes app. Keep summaries concise, concrete, and useful for later review.",
        },
        {
          role: "user",
          content: `Create a short note-ready summary for this voice memo transcript:\n\n${transcript}`,
        },
      ],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "voice_memo_summary",
          strict: true,
          schema: {
            type: "object",
            additionalProperties: false,
            properties: {
              title: {
                type: "string",
                description: "A concise note title derived from the transcript.",
              },
              summary: {
                type: "string",
                description: "A 2-4 sentence summary of the memo.",
              },
              highlights: {
                type: "array",
                items: { type: "string" },
                description: "Three to five key takeaways.",
              },
              actionItems: {
                type: "array",
                items: { type: "string" },
                description:
                  "Concrete follow-ups mentioned or implied by the memo. Return an empty array if none exist.",
              },
            },
            required: ["title", "summary", "highlights", "actionItems"],
          },
        },
      },
    }),
  });

  if (!summaryResponse.ok) {
    return NextResponse.json(
      { error: await parseError(summaryResponse) },
      { status: summaryResponse.status },
    );
  }

  const summaryPayload = (await summaryResponse.json()) as {
    choices?: Array<{
      message?: {
        content?: string | null;
        refusal?: string | null;
      };
    }>;
  };

  const content = summaryPayload.choices?.[0]?.message?.content;

  if (!content) {
    return NextResponse.json(
      { error: "The summary model did not return usable content." },
      { status: 502 },
    );
  }

  const parsedSummary = JSON.parse(content) as SummaryPayload;

  return NextResponse.json({
    transcript,
    ...parsedSummary,
  });
}
