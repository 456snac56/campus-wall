/* ==========================================================================
   POST /api/posts/:id/like — 心动点赞 / 取消点赞
   ========================================================================== */

import { jsonResponse, errorResponse } from '../../_utils.js';

export async function onRequestPost({ request, env, params }) {
  if (!env.DB) return errorResponse('未检测到 D1 数据库绑定 (DB)。', 503);

  const postId = Number(params.id);
  if (!Number.isInteger(postId) || postId <= 0) {
    return errorResponse('无效的纸条编号', 400);
  }

  let delta = 1;
  try {
    const body = await request.json();
    delta = Number(body.delta) < 0 ? -1 : 1;
  } catch {
    delta = 1;
  }

  const now = Date.now();
  await env.DB.prepare(
    'UPDATE posts SET likes = MAX(0, likes + ?), updated_at = ? WHERE id = ?'
  )
    .bind(delta, now, postId)
    .run();

  const row = await env.DB.prepare('SELECT id, likes FROM posts WHERE id = ?')
    .bind(postId)
    .first();

  if (!row) return errorResponse('纸条不存在', 404);

  return jsonResponse({
    id: Number(row.id),
    likes: Number(row.likes),
    version: now
  });
}
