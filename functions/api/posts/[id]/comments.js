/* ==========================================================================
   POST /api/posts/:id/comments — 发表匿名评论
   ========================================================================== */

import { jsonResponse, errorResponse } from '../../_utils.js';

export async function onRequestPost({ request, env, params }) {
  if (!env.DB) return errorResponse('未检测到 D1 数据库绑定 (DB)。', 503);

  const postId = Number(params.id);
  if (!Number.isInteger(postId) || postId <= 0) {
    return errorResponse('无效的纸条编号', 400);
  }

  let payload;
  try {
    payload = await request.json();
  } catch {
    return errorResponse('请求体不是有效的 JSON', 400);
  }

  const text = String(payload.text || '').trim();
  const author = String(payload.author || '匿名校友').trim().slice(0, 20) || '匿名校友';
  if (!text || text.length > 160) {
    return errorResponse('评论不能为空且不能超过 160 字', 400);
  }

  const existing = await env.DB.prepare('SELECT id FROM posts WHERE id = ?')
    .bind(postId)
    .first();
  if (!existing) return errorResponse('纸条不存在', 404);

  const now = Date.now();
  const commentId = `c_${now}_${Math.random().toString(36).slice(2, 7)}`;

  await env.DB.batch([
    env.DB.prepare(
      'INSERT INTO comments (id, post_id, author, text, created_at) VALUES (?, ?, ?, ?, ?)'
    ).bind(commentId, postId, author, text, now),
    env.DB.prepare('UPDATE posts SET updated_at = ? WHERE id = ?').bind(now, postId)
  ]);

  return jsonResponse(
    {
      comment: {
        id: commentId,
        author,
        text,
        createdAt: now
      },
      version: now
    },
    201
  );
}
