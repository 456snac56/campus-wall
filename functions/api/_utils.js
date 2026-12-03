/* ==========================================================================
   Cloudflare Pages Functions — 公共工具与数据格式转换
   ========================================================================== */

export const VALID_CATEGORIES = new Set(['confession', 'seek', 'daily']);

export function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}

export function errorResponse(message, status = 400) {
  return jsonResponse({ error: message }, status);
}

export function mapPostRow(row, comments = []) {
  let tags = [];
  try {
    const parsed = JSON.parse(row.tags || '[]');
    if (Array.isArray(parsed)) tags = parsed;
  } catch {
    tags = [];
  }

  return {
    id: Number(row.id),
    category: row.category,
    title: row.title || '',
    body: row.body,
    tags,
    author: row.author,
    avatar: row.avatar || '📝',
    anonymous: Boolean(row.anonymous),
    pinned: Boolean(row.pinned),
    washi: Boolean(row.washi),
    washiStyle: row.washi_style || 'default',
    highlight: Boolean(row.highlight),
    poetic: Boolean(row.poetic),
    tilt: typeof row.tilt === 'number' ? row.tilt : Number(row.tilt) || 0,
    likes: Number(row.likes) || 0,
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
    comments
  };
}

export async function getWallVersion(db) {
  const row = await db
    .prepare('SELECT COALESCE(MAX(updated_at), 0) AS version FROM posts')
    .first();
  return Number(row?.version || 0);
}
