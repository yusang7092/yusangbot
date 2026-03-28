import { jest } from '@jest/globals';

const mockCreate = jest.fn();
jest.unstable_mockModule('openai', () => ({
  default: jest.fn(() => ({
    chat: { completions: { create: mockCreate } },
  })),
}));

const { reviewCode } = await import('../lib/reviewer.js');

const SAMPLE_FILES = [
  { path: 'src/App.jsx', content: 'export default function App() { return <div>Hello</div>; }' },
];

describe('reviewCode', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.OPENROUTER_API_KEY = 'test-key';
    mockCreate.mockResolvedValue({
      choices: [{ message: { content: '✅ 잘 된 점\n• 구조 명확함' } }],
    });
  });

  test('OpenRouter에 파일 내용을 전달하고 리뷰를 반환한다', async () => {
    const result = await reviewCode(SAMPLE_FILES, null);
    expect(result).toContain('✅ 잘 된 점');
    expect(mockCreate).toHaveBeenCalledTimes(1);
  });

  test('이전 리뷰가 있으면 프롬프트에 포함한다', async () => {
    await reviewCode(SAMPLE_FILES, '이전 리뷰 내용');
    const callArgs = mockCreate.mock.calls[0][0];
    const userMessage = callArgs.messages.find(m => m.role === 'user').content;
    expect(userMessage).toContain('이전 리뷰');
  });

  test('이전 리뷰가 없으면 첫 리뷰 문구를 프롬프트에 포함한다', async () => {
    await reviewCode(SAMPLE_FILES, null);
    const callArgs = mockCreate.mock.calls[0][0];
    const userMessage = callArgs.messages.find(m => m.role === 'user').content;
    expect(userMessage).toContain('첫 리뷰');
  });
});
