import OpenAI from 'openai';

export async function reviewCode(files, previousReview) {
  const client = new OpenAI({
    baseURL: 'https://openrouter.ai/api/v1',
    apiKey: (process.env.OPENROUTER_API_KEY ?? '').trim(),
  });

  const fileContents = files
    .map(f => `### ${f.path}\n\`\`\`\n${f.content}\n\`\`\``)
    .join('\n\n');

  const comparisonSection = previousReview
    ? `\n이전 리뷰 내용:\n${previousReview}\n\n이전 리뷰와 비교해서 📈 지난 리뷰 대비 개선된 점 섹션을 반드시 포함해주세요.`
    : '\n📈 섹션에는 "첫 리뷰입니다"라고 적어주세요.';

  const userPrompt = `다음 코드를 한국어로 리뷰해주세요:

${fileContents}
${comparisonSection}

반드시 아래 형식을 사용하세요:
✅ 잘 된 점
• (내용)

⚠️ 개선 제안
• (내용)

🐛 버그 가능성
• (내용)

📈 지난 리뷰 대비 개선된 점
• (내용)`;

  const response = await client.chat.completions.create({
    model: 'deepseek/deepseek-chat',
    messages: [
      {
        role: 'system',
        content: '당신은 전문 코드 리뷰어입니다. 구체적이고 실용적인 피드백을 한국어로 제공하세요.',
      },
      { role: 'user', content: userPrompt },
    ],
    max_tokens: 2000,
  });

  return response.choices[0].message.content;
}
