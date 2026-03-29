import crypto from 'crypto';
import { waitUntil } from '@vercel/functions';
import { fetchRepoFiles } from '../lib/github.js';
import { reviewCode } from '../lib/reviewer.js';
import { getLastReview, saveReview } from '../lib/supabase.js';
import { postToSlack } from '../lib/slack-poster.js';

export const config = { api: { bodyParser: false } };

function getProjects() {
  return {
    '시험 학습 도구': process.env.GITHUB_REPO,
  };
}

async function getRawBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => { body += chunk.toString(); });
    req.on('end', () => resolve(body));
    req.on('error', reject);
  });
}

function verifySignature(rawBody, timestamp, signature) {
  if (!timestamp || !signature) return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;

  const sigBase = `v0:${timestamp}:${rawBody}`;
  const computed = 'v0=' + crypto
    .createHmac('sha256', process.env.SLACK_SIGNING_SECRET)
    .update(sigBase)
    .digest('hex');

  try {
    return crypto.timingSafeEqual(Buffer.from(computed), Buffer.from(signature));
  } catch {
    return false;
  }
}

async function doReview(repo, projectName, responseUrl) {
  try {
    await postToSlack(responseUrl, `⏳ 1단계: 파일 가져오는 중...`);
    const [files, lastReview] = await Promise.all([
      fetchRepoFiles(repo),
      getLastReview(projectName),
    ]);

    await postToSlack(responseUrl, `⏳ 2단계: 파일 ${files.length}개 가져옴. AI 리뷰 요청 중...`);
    const reviewText = await reviewCode(files, lastReview?.review_text ?? null);

    await postToSlack(responseUrl, `⏳ 3단계: 리뷰 완료. 저장 중...`);
    const commitSha = files[0]?.sha ?? 'unknown';
    await saveReview(projectName, reviewText, commitSha);

    const header = `🔍 유상봇 코드리뷰 — ${projectName}\n${'─'.repeat(30)}\n📁 검토한 파일: ${files.length}개\n\n`;
    await postToSlack(responseUrl, header + reviewText);
  } catch (err) {
    await postToSlack(responseUrl, `❌ 코드리뷰 중 오류가 발생했습니다: ${err.message}\n스택: ${err.stack?.split('\n')[1] ?? ''}`);
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const rawBody = await getRawBody(req);
  const timestamp = req.headers['x-slack-request-timestamp'];
  const signature = req.headers['x-slack-signature'];

  // 임시: 서명 검증 비활성화 (디버깅용)
  // if (!verifySignature(rawBody, timestamp, signature)) {
  //   return res.status(401).json({ error: 'Invalid signature' });
  // }

  const params = new URLSearchParams(rawBody);
  const command = params.get('command');
  const text = params.get('text')?.trim() ?? '';
  const responseUrl = params.get('response_url');

  if (command !== '/codereview') {
    return res.status(200).json({ text: '알 수 없는 명령어입니다.' });
  }

  const repo = getProjects()[text];
  if (!repo) {
    return res.status(200).json({ text: `등록되지 않은 프로젝트입니다: "${text}"` });
  }

  res.status(200).json({ text: `🔍 유상봇이 "${text}" 코드리뷰를 시작합니다...` });

  waitUntil(doReview(repo, text, responseUrl));
}
