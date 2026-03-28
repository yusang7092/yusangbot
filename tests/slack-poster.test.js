import { jest } from '@jest/globals';

const mockFetch = jest.fn();
global.fetch = mockFetch;

const { postToSlack } = await import('../lib/slack-poster.js');

describe('postToSlack', () => {
  beforeEach(() => jest.clearAllMocks());

  test('response_url로 POST 요청을 보낸다', async () => {
    mockFetch.mockResolvedValue({ ok: true });

    await postToSlack('https://hooks.slack.com/test', '리뷰 결과');

    expect(mockFetch).toHaveBeenCalledWith(
      'https://hooks.slack.com/test',
      expect.objectContaining({ method: 'POST' })
    );

    const body = JSON.parse(mockFetch.mock.calls[0][1].body);
    expect(body.text).toBe('리뷰 결과');
    expect(body.response_type).toBe('in_channel');
  });

  test('요청 실패 시 에러를 던진다', async () => {
    mockFetch.mockResolvedValue({ ok: false, status: 500 });
    await expect(postToSlack('https://hooks.slack.com/test', '내용')).rejects.toThrow('500');
  });
});
