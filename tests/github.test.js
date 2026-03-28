import { jest } from '@jest/globals';

const mockGetTree = jest.fn();
const mockGetBlob = jest.fn();
const mockReposGet = jest.fn();

jest.unstable_mockModule('@octokit/rest', () => ({
  Octokit: jest.fn(() => ({
    repos: { get: mockReposGet },
    git: { getTree: mockGetTree, getBlob: mockGetBlob },
  })),
}));

const { fetchRepoFiles } = await import('../lib/github.js');

describe('fetchRepoFiles', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.GITHUB_TOKEN = 'test-token';

    mockReposGet.mockResolvedValue({ data: { default_branch: 'main' } });
    mockGetTree.mockResolvedValue({
      data: {
        tree: [
          { type: 'blob', path: 'src/App.jsx', sha: 'sha1', size: 1000 },
          { type: 'blob', path: 'node_modules/react/index.js', sha: 'sha2', size: 500 },
          { type: 'blob', path: 'src/utils.js', sha: 'sha3', size: 800 },
          { type: 'tree', path: 'src', sha: 'sha4', size: 0 },
        ],
      },
    });
    mockGetBlob.mockResolvedValue({
      data: { content: Buffer.from('const x = 1;').toString('base64') },
    });
  });

  test('node_modules를 제외한 파일만 반환한다', async () => {
    const files = await fetchRepoFiles('owner/repo');
    const paths = files.map(f => f.path);
    expect(paths).not.toContain('node_modules/react/index.js');
    expect(paths).toContain('src/App.jsx');
  });

  test('파일 내용을 base64 디코딩해서 반환한다', async () => {
    const files = await fetchRepoFiles('owner/repo');
    expect(files[0].content).toBe('const x = 1;');
  });

  test('tree 타입은 제외한다', async () => {
    const files = await fetchRepoFiles('owner/repo');
    const paths = files.map(f => f.path);
    expect(paths).not.toContain('src');
  });
});
