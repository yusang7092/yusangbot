import { createClient } from '@supabase/supabase-js';

function getClient() {
  return createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY);
}

export async function getLastReview(projectName) {
  const supabase = getClient();
  const { data, error } = await supabase
    .from('code_reviews')
    .select('review_text, commit_sha, created_at')
    .eq('project_name', projectName)
    .order('created_at', { ascending: false })
    .limit(1)
    .single();

  if (error || !data) return null;
  return data;
}

export async function saveReview(projectName, reviewText, commitSha) {
  const supabase = getClient();
  const { error } = await supabase
    .from('code_reviews')
    .insert({ project_name: projectName, review_text: reviewText, commit_sha: commitSha });

  if (error) throw error;
}
