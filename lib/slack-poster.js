export async function postToSlack(responseUrl, text) {
  const response = await fetch(responseUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ response_type: 'in_channel', text }),
  });

  if (!response.ok) {
    throw new Error(`Slack 전송 실패: ${response.status}`);
  }
}
