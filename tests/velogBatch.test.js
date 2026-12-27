import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchPage } from '../scripts/lib/velog-batch.js';
import { collectPosts } from '../scripts/lib/velog-pagination.js';

const post = {id:'a', title:'One', url_slug:'one', body:'# Heading', is_private:false};

test('public bodies arrive with cursor pages without individual HTML requests', async () => {
  const inputs = [];
  const request = async (url, options) => {
    const {query, variables} = JSON.parse(options.body);
    assert.match(query, /posts\(input: \$input\)/);
    assert.match(query, /\bbody\b/);
    inputs.push(variables.input);
    return {data:{data:{posts:inputs.length === 1 ? [post] : []}}};
  };
  const posts = await collectPosts(cursor => fetchPage({username:'writer', cursor}, request));
  assert.deepEqual(posts, [post]);
  assert.deepEqual(inputs, [{username:'writer', limit:20}, {username:'writer', limit:20, cursor:'a'}]);
});

test('partial pages, private posts and missing bodies abort the refresh', async () => {
  for (const data of [
    {data:{}}, {errors:[{}], data:{posts:[post]}},
    {data:{posts:[post, {...post, is_private:true}]}},
    {data:{posts:[{...post, body:' '}]}}
  ]) {
    await assert.rejects(fetchPage({username:'writer'}, async () => ({data})));
  }
});
