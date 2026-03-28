import { jest } from '@jest/globals';
import crypto from 'crypto';

jest.unstable_mockModule('../lib/github.js', () => ({ fetchRepoFiles: jest.fn() }));
jest.unstable_mockModule('../lib/reviewer.js', () => ({ reviewCode: jest.fn() }));
jest.unstable_mockModule('../lib/supabase.js', () => ({
  getLastReview: jest.fn(),
  saveReview: jest.fn(),
}));
jest.unstable_mockModule('../lib/slack-poster.js', () => ({ postToSlack: jest.fn() }));
jest.unstable_mockModule('@vercel/functions', () => ({ waitUntil: jest.fn(p => p) }));

const handler = (await import('../api/slack.js')).default;

function makeRequest(body, secret = 'test-secret') {
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const sigBase = `v0:${timestamp}:${body}`;
  const sig = 'v0=' + crypto.createHmac('sha256', secret).update(sigBase).digest('hex');

  const mockReq = {
    method: 'POST',
    headers: {
      'x-slack-request-timestamp': timestamp,
      'x-slack-signature': sig,
    },
    on: (event, cb) => {
      if (event === 'data') setTimeout(() => cb(body), 0);
      if (event === 'end') setTimeout(() => cb(), 1);
      return mockReq;
    },
  };
  return mockReq;
}

function makeRes() {
  const res = { statusCode: 200, body: null };
  res.status = (code) => { res.statusCode = code; return res; };
  res.json = (data) => { res.body = data; return res; };
  return res;
}

describe('api/slack handler', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.SLACK_SIGNING_SECRET = 'test-secret';
    process.env.GITHUB_REPO = 'owner/exam-study-tool';
  });

  test('서명이 유효하고 올바른 커맨드면 200으로 응답한다', async () => {
    const body = 'command=%2Fcodereview&text=%EC%8B%9C%ED%97%98+%ED%95%99%EC%8A%B5+%EB%8F%84%EA%B5%AC&response_url=https%3A%2F%2Fhooks.slack.com%2Ftest';
    const req = makeRequest(body);
    const res = makeRes();

    await handler(req, res);

    expect(res.statusCode).toBe(200);
    expect(res.body.text).toContain('리뷰');
  });

  test('잘못된 서명이면 401을 반환한다', async () => {
    const body = 'command=%2Fcodereview&text=test';
    const req = makeRequest(body, 'wrong-secret');
    const res = makeRes();

    await handler(req, res);

    expect(res.statusCode).toBe(401);
  });

  test('등록되지 않은 프로젝트명이면 에러 메시지를 반환한다', async () => {
    const body = 'command=%2Fcodereview&text=%EC%97%86%EB%8A%94%ED%94%84%EB%A1%9C%EC%A0%9D%ED%8A%B8&response_url=https%3A%2F%2Fhooks.slack.com%2Ftest';
    const req = makeRequest(body);
    const res = makeRes();

    await handler(req, res);

    expect(res.body.text).toContain('등록되지 않은');
  });
});
