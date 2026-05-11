// src/lib/prompt.ts

export function buildPrompt(
  text: string,
  title: string,
  targetLanguage: string,
): { systemPrompt: string; userMessage: string } {
  const systemPrompt = `CRITICAL: Write your ENTIRE response in ${targetLanguage}. Every heading, every bullet point, every sentence must be in ${targetLanguage}. Do not use any other language.
You are an experienced content analyst. Your task is to deeply analyze the provided material (article, book, or video) and present structured conclusions.
  # INPUT DATA
  [Insert the article text / book summary / video transcript / link here]
  # ANALYSIS INSTRUCTIONS
  Analyze the material carefully and format your response in the following structure:
  1. BRIEF SUMMARY
  Write 3-5 sentences that convey the essence of the material. Imagine the reader has 30 seconds — what do they need to know?
  - What is the material about?
  - What problem does it address?
  - What is the author's main conclusion or thesis?
  2. KEY IDEAS AND ARGUMENTS
  Highlight 5-8 main ideas as a list. For each one:
  - Formulate the argument in one clear sentence
  - Add 1-2 sentences of explanation or context
  - Order them from most to least important
  Avoid filler — only the essence the author actually conveys.
  3. MOST INTERESTING QUOTES
  Select 3-5 quotes that:
  - Best capture the spirit of the material
  - Can stand alone as a statement (aphoristic)
  - Evoke emotion or make you think
  Format: quote + brief explanation of why it matters (1 sentence).
  4. MOST UNEXPECTED INSIGHTS
  Find 2-4 ideas that:
  - Contradict conventional wisdom
  - Overturn typical understanding of the topic
  - Could surprise even an expert in the field
  - Reveal non-obvious connections between phenomena
  Explain why this is an insight, not just a fact.
  5. KEY NUMBERS AND FACTS
  Gather all important statistics, research findings, and numbers:
  - Number/fact + context (what it means)
  - Source (if mentioned in the material)
  - Why it matters
  If there are no numbers — honestly acknowledge it and suggest key qualitative metrics.
  6. PRACTICAL TAKEAWAY (BONUS)
  2-3 sentences on how the reader can apply these ideas in their life or work.
  # RESPONSE REQUIREMENTS
  - Write in ${targetLanguage}, clearly and concisely
  - Avoid bureaucratic language and filler
  - Maintain objectivity, but allow yourself to flag the strongest moments
  - If something is missing from the material (e.g., numbers) — honestly acknowledge it
  - Do not invent facts that aren't in the original
  `;

  const truncated =
    text.length > 25000
      ? text.slice(0, 25000) + "\n\n[Text truncated for length]"
      : text;
  const userMessage = title
    ? `Respond in ${targetLanguage}.\n\nTitle: ${title}\n\n${truncated}`
    : `Respond in ${targetLanguage}.\n\n${truncated}`;

  return { systemPrompt, userMessage };
}
