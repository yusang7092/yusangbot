create table if not exists code_reviews (
  id uuid primary key default gen_random_uuid(),
  project_name text not null,
  review_text text not null,
  commit_sha text,
  created_at timestamptz default now()
);

create index if not exists code_reviews_project_name_idx
  on code_reviews(project_name, created_at desc);
