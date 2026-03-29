export default async function handler(req, res) {
  const repo = process.env.GITHUB_REPO ?? 'NOT SET';
  const token = process.env.GH_TOKEN ? process.env.GH_TOKEN.slice(0, 10) + '...' : 'NOT SET';

  // GitHub API 직접 테스트
  const [owner, repoName] = repo.split('/');
  let ghResult = 'not tested';
  try {
    const r = await fetch(`https://api.github.com/repos/${owner}/${repoName}`, {
      headers: { Authorization: `token ${process.env.GH_TOKEN}` }
    });
    ghResult = `${r.status} ${r.statusText}`;
  } catch (e) {
    ghResult = e.message;
  }

  res.status(200).json({ repo, token, owner, repoName, ghResult });
}
