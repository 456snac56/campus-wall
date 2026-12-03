/* ==========================================================================
   POST /api/posts/:id/report — 记录内容举报反馈
   ========================================================================== */

import { jsonResponse, errorResponse } from '../../_utils.js';

export async function onRequestPost({ env, params }) {
  if (!env.DB) return errorResponse('未检测到 D1 数据库绑定 (DB)。', 503);

  const postId = Number(params.id);
  if (!Number.isInteger(postId) || postId <= 0) {
    return errorResponse('无效的纸条编号', 400);
  }

  await env.DB.prepare('INSERT INTO reports (post_id, created_at) VALUES (?, ?)')
    .bind(postId, Date.now())
    .run();

  return jsonResponse({ ok: true });
}
