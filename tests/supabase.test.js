import { jest } from '@jest/globals';

const mockSingle = jest.fn();
const mockLimit = jest.fn(() => ({ single: mockSingle }));
const mockOrder = jest.fn(() => ({ limit: mockLimit }));
const mockEq = jest.fn(() => ({ order: mockOrder }));
const mockSelect = jest.fn(() => ({ eq: mockEq }));
const mockInsert = jest.fn();
const mockFrom = jest.fn(() => ({ select: mockSelect, insert: mockInsert }));

jest.unstable_mockModule('@supabase/supabase-js', () => ({
  createClient: jest.fn(() => ({ from: mockFrom })),
}));

const { getLastReview, saveReview } = await import('../lib/supabase.js');

describe('getLastReview', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.SUPABASE_URL = 'https://test.supabase.co';
    process.env.SUPABASE_ANON_KEY = 'test-key';
  });

  test('이전 리뷰가 있으면 review_text를 반환한다', async () => {
    mockSingle.mockResolvedValue({
      data: { review_text: '이전 리뷰 내용', commit_sha: 'abc123' },
      error: null,
    });

    const result = await getLastReview('시험 학습 도구');
    expect(result.review_text).toBe('이전 리뷰 내용');
    expect(mockEq).toHaveBeenCalledWith('project_name', '시험 학습 도구');
  });

  test('이전 리뷰가 없으면 null을 반환한다', async () => {
    mockSingle.mockResolvedValue({ data: null, error: { code: 'PGRST116' } });
    const result = await getLastReview('시험 학습 도구');
    expect(result).toBeNull();
  });
});

describe('saveReview', () => {
  test('리뷰를 Supabase에 저장한다', async () => {
    mockInsert.mockResolvedValue({ error: null });

    await saveReview('시험 학습 도구', '리뷰 내용', 'abc123');

    expect(mockInsert).toHaveBeenCalledWith({
      project_name: '시험 학습 도구',
      review_text: '리뷰 내용',
      commit_sha: 'abc123',
    });
  });

  test('저장 실패 시 에러를 던진다', async () => {
    mockInsert.mockResolvedValue({ error: new Error('DB 오류') });
    await expect(saveReview('시험 학습 도구', '내용', 'sha')).rejects.toThrow();
  });
});
