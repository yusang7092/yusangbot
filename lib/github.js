import { Octokit } from '@octokit/rest';

const IGNORE_PATTERNS = ['node_modules', 'dist', 'build', '.next', 'coverage', '.git'];
const MAX_FILE_SIZE = 50000;
const MAX_FILES = 10;

function shouldIgnore(path) {
  return IGNORE_PATTERNS.some(p => path.includes(p));
}

function prioritize(files) {
  return files.sort((a, b) => {
    const aIsSrc = a.path.startsWith('src/');
    const bIsSrc = b.path.startsWith('src/');
    if (aIsSrc && !bIsSrc) return -1;
    if (!aIsSrc && bIsSrc) return 1;
    return 0;
  });
}

export async function fetchRepoFiles(repo) {
  const octokit = new Octokit({ auth: process.env.GH_TOKEN });
  const [owner, repoName] = repo.trim().split('/');

  const { data: repoData } = await octokit.repos.get({ owner, repo: repoName });
  const branch = repoData.default_branch;

  const { data: treeData } = await octokit.git.getTree({
    owner,
    repo: repoName,
    tree_sha: branch,
    recursive: 'true',
  });

  const blobs = treeData.tree.filter(
    item =>
      item.type === 'blob' &&
      !shouldIgnore(item.path) &&
      (item.size ?? 0) < MAX_FILE_SIZE
  );

  const selected = prioritize(blobs).slice(0, MAX_FILES);

  const contents = await Promise.all(
    selected.map(async file => {
      const { data } = await octokit.git.getBlob({
        owner,
        repo: repoName,
        file_sha: file.sha,
      });
      const content = Buffer.from(data.content, 'base64').toString('utf-8');
      return { path: file.path, content, sha: file.sha };
    })
  );

  return contents;
}
