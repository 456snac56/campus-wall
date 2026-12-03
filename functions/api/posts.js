/* ==========================================================================
   GET  /api/posts?since=<version>  — 获取表白墙全量/增量实时同步数据
   POST /api/posts                  — 发布新纸条并写入 Cloudflare D1
   ========================================================================== */

import {
  VALID_CATEGORIES,
  jsonResponse,
  errorResponse,
  mapPostRow,
  getWallVersion
} from './_utils.js';

export async function onRequestGet({ request, env }) {
  if (!env.DB) {
    return errorResponse('未检测到 D1 数据库绑定 (DB)，请先在 Cloudflare Pages 绑定 D1 数据库。', 503);
  }

  const url = new URL(request.url);
  const since = Number(url.searchParams.get('since') || '0');
  const version = await getWallVersion(env.DB);

  // 如果客户端版本已是最新，直接返回轻量响应以节省流量与渲染
  if (since > 0 && version > 0 && since >= version) {
    return jsonResponse({ unchanged: true, version, serverTime: Date.now() });
  }

  const postsResult = await env.DB.prepare(
    'SELECT * FROM posts ORDER BY pinned DESC, created_at DESC LIMIT 200'
  ).all();

  const commentsResult = await env.DB.prepare(
    'SELECT id, post_id, author, text, created_at FROM comments ORDER BY created_at ASC'
  ).all();

  const commentsByPost = new Map();
  for (const c of commentsResult.results || []) {
    const pid = Number(c.post_id);
    if (!commentsByPost.has(pid)) commentsByPost.set(pid, []);
    commentsByPost.get(pid).push({
      id: c.id,
      author: c.author,
      text: c.text,
      createdAt: Number(c.created_at)
    });
  }

  const posts = (postsResult.results || []).map((row) =>
    mapPostRow(row, commentsByPost.get(Number(row.id)) || [])
  );

  return jsonResponse({
    unchanged: false,
    version,
    serverTime: Date.now(),
    posts
  });
}

export async function onRequestPost({ request, env }) {
  if (!env.DB) {
    return errorResponse('未检测到 D1 数据库绑定 (DB)。', 503);
  }

  let payload;
  try {
    payload = await request.json();
  } catch {
    return errorResponse('请求体不是有效的 JSON', 400);
  }

  const category = String(payload.category || '').trim();
  const title = String(payload.title || '').trim().slice(0, 32);
  const body = String(payload.body || '').trim();
  const author = String(payload.author || '匿名同学').trim().slice(0, 20) || '匿名同学';
  const avatar = String(payload.avatar || '📝').trim().slice(0, 4) || '📝';
  const anonymous = payload.anonymous ? 1 : 0;
  const washi = payload.washi ? 1 : 0;
  const washiStyle = category === 'seek' ? 'pink' : 'default';
  const poetic = category === 'confession' ? 1 : 0;

  if (!VALID_CATEGORIES.has(category)) {
    return errorResponse('无效的纸条分类', 400);
  }
  if (!body || body.length > 300) {
    return errorResponse('正文不能为空且不能超过 300 字', 400);
  }

  const tags = Array.isArray(payload.tags)
    ? payload.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 4)
    : [];

  const tiltPool = [-2.0, -1.5, -1.0, 1.0, 1.6, 2.0];
  const tilt = tiltPool[Math.floor(Math.random() * tiltPool.length)];
  const now = Date.now();

  const insertResult = await env.DB.prepare(
    `INSERT INTO posts
      (category, title, body, tags, author, avatar, anonymous, pinned, washi, washi_style, highlight, poetic, tilt, likes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, 0, ?, ?, 1, ?, ?)`
  )
    .bind(
      category,
      title,
      body,
      JSON.stringify(tags),
      author,
      avatar,
      anonymous,
      washi,
      washiStyle,
      poetic,
      tilt,
      now,
      now
    )
    .run();

  const newId = Number(insertResult.meta?.last_row_id);
  const row = await env.DB.prepare('SELECT * FROM posts WHERE id = ?').bind(newId).first();
  const post = mapPostRow(row, []);

  return jsonResponse({ post, version: now }, 201);
}
