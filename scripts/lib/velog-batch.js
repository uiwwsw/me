import { requestVelog, VELOG_GRAPHQL_URL } from './velog-request.js';

const query = `
  query velogPosts($input: GetPostsInput!) {
    posts(input: $input) {
      id title url_slug released_at body tags short_description is_private
    }
  }
`;

export async function fetchPage({ username, cursor }, request = requestVelog) {
  const input = { username, limit: 20 };
  if (cursor) input.cursor = cursor;
  const { data: json } = await request(VELOG_GRAPHQL_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables: { input } }),
  }, { format: 'json' });

  // An invalid or partial page must never look like the end of the archive.
  const posts = json?.data?.posts;
  if (json?.errors?.length || !Array.isArray(posts)) throw new Error('Invalid Velog page');
  for (const post of posts) {
    if (post?.is_private !== false) throw new Error('Expected a public post');
    if (!post.title || !post.url_slug || typeof post.body !== 'string' || !post.body.trim())
      throw new Error('Incomplete Velog post');
  }
  return posts;
}
