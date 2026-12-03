/* ==========================================================================
   学校表白墙 (Campus Confession Wall) — 主应用交互逻辑
   支持 Cloudflare Pages Functions + D1 云端实时同步（含本地离线优雅降级）
   ========================================================================== */

import { CATEGORIES, QUICK_TAGS, ANON_ALIASES, SEED_POSTS } from './data.js';
import { renderSharePoster } from './poster.js';

const STORAGE_KEYS = {
  POSTS: 'ccw_posts_v2',
  LIKED: 'ccw_liked_v1',
  SAVED: 'ccw_saved_v1',
  THEME: 'ccw_theme_v1'
};

const SYNC_INTERVAL_MS = 4000;

const state = {
  posts: [],
  likedIds: new Set(),
  savedIds: new Set(),
  theme: 'zine', // 默认锁定方案二：多巴胺手账拼贴
  activeCategory: 'all',
  sortBy: 'newest', // newest | hot | saved
  searchQuery: '',
  selectedPublishCat: 'confession',
  currentDetailPostId: null,
  currentPosterPostId: null,
  // 云端实时同步状态
  cloudMode: false,
  lastVersion: 0,
  syncTimer: null,
  isSyncing: false
};

// === DOM 引用 ===
const els = {
  wallGrid: document.getElementById('wallGrid'),
  emptyState: document.getElementById('emptyState'),
  categoryPills: document.getElementById('categoryPills'),
  searchInput: document.getElementById('searchInput'),
  searchClearBtn: document.getElementById('searchClearBtn'),
  syncStatusText: document.getElementById('syncStatusText'),
  statTotalPosts: document.getElementById('statTotalPosts'),
  statTotalLikes: document.getElementById('statTotalLikes'),
  statTotalComments: document.getElementById('statTotalComments'),
  publishModal: document.getElementById('publishModal'),
  publishForm: document.getElementById('publishForm'),
  publishCatGrid: document.getElementById('publishCatGrid'),
  postTitle: document.getElementById('postTitle'),
  postBody: document.getElementById('postBody'),
  charCount: document.getElementById('charCount'),
  quickTagsWrap: document.getElementById('quickTagsWrap'),
  postAnonymous: document.getElementById('postAnonymous'),
  postWashi: document.getElementById('postWashi'),
  customAuthorGroup: document.getElementById('customAuthorGroup'),
  postAuthor: document.getElementById('postAuthor'),
  detailModal: document.getElementById('detailModal'),
  detailModalTitle: document.getElementById('detailModalTitle'),
  detailModalBody: document.getElementById('detailModalBody'),
  posterModal: document.getElementById('posterModal'),
  posterCanvas: document.getElementById('posterCanvas'),
  downloadPosterBtn: document.getElementById('downloadPosterBtn'),
  copyPostTextBtn: document.getElementById('copyPostTextBtn'),
  toastContainer: document.getElementById('toastContainer')
};

// === 工具函数 ===
function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatRelativeTime(ts) {
  const diff = Math.max(0, Date.now() - ts);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return '刚刚';
  if (mins < 60) return `${mins} 分钟前`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} 小时前`;
  const days = Math.floor(hours / 24);
  return `${days} 天前`;
}

function showToast(message) {
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  els.toastContainer.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(8px)';
    toast.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
    setTimeout(() => toast.remove(), 220);
  }, 2400);
}

function updateSyncStatusLabel() {
  if (!els.syncStatusText) return;
  if (state.cloudMode) {
    els.syncStatusText.textContent = 'CLOUDFLARE D1 · 实时同步中 · 全校互通';
  } else {
    els.syncStatusText.textContent = 'CAMPUS BULLETIN · 本地预览模式';
  }
}

// === 本地状态加载与持久化 ===
function loadLocalState() {
  try {
    const savedPosts = localStorage.getItem(STORAGE_KEYS.POSTS);
    const parsed = savedPosts ? JSON.parse(savedPosts) : structuredClone(SEED_POSTS);
    state.posts = Array.isArray(parsed)
      ? parsed.filter((p) => p && CATEGORIES[p.category] && p.category !== 'all')
      : structuredClone(SEED_POSTS);
  } catch {
    state.posts = structuredClone(SEED_POSTS);
  }

  try {
    const liked = JSON.parse(localStorage.getItem(STORAGE_KEYS.LIKED) || '[]');
    state.likedIds = new Set(liked);
  } catch {
    state.likedIds = new Set();
  }

  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.SAVED) || '[]');
    state.savedIds = new Set(saved);
  } catch {
    state.savedIds = new Set();
  }

  const storedTheme = localStorage.getItem(STORAGE_KEYS.THEME);
  state.theme = ['zine', 'sunset', 'aurora'].includes(storedTheme) ? storedTheme : 'zine';
}

function saveLocalPosts() {
  try {
    localStorage.setItem(STORAGE_KEYS.POSTS, JSON.stringify(state.posts));
  } catch { /* ignore */ }
}

function saveInteractions() {
  try {
    localStorage.setItem(STORAGE_KEYS.LIKED, JSON.stringify([...state.likedIds]));
    localStorage.setItem(STORAGE_KEYS.SAVED, JSON.stringify([...state.savedIds]));
  } catch { /* ignore */ }
}

// === 云端 API 与实时同步 ===
async function apiFetch(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return data;
}

async function syncFromCloud({ isInitial = false } = {}) {
  if (state.isSyncing) return;
  state.isSyncing = true;
  try {
    const query = !isInitial && state.lastVersion > 0 ? `?since=${state.lastVersion}` : '';
    const data = await apiFetch(`/api/posts${query}`);

    if (!state.cloudMode) {
      state.cloudMode = true;
      updateSyncStatusLabel();
    }

    if (data.unchanged) {
      return;
    }

    const incoming = (data.posts || []).filter((p) => p && CATEGORIES[p.category] && p.category !== 'all');
    const prevIds = new Set(state.posts.map((p) => p.id));
    const hasBrandNew = !isInitial && incoming.some((p) => !prevIds.has(p.id));

    state.posts = incoming;
    state.lastVersion = Number(data.version || Date.now());
    saveLocalPosts();
    renderWall();

    // 若详情弹窗正打开，实时刷新该纸条的热评列表（保留输入框已有内容）
    if (!isInitial && els.detailModal.classList.contains('open') && state.currentDetailPostId) {
      refreshOpenDetailComments(state.currentDetailPostId);
    }

    if (hasBrandNew) {
      showToast('墙上有新纸条贴上啦 ✨');
    }
  } catch {
    if (isInitial) {
      state.cloudMode = false;
      updateSyncStatusLabel();
    }
  } finally {
    state.isSyncing = false;
  }
}

function startRealtimeSync() {
  if (state.syncTimer) clearInterval(state.syncTimer);
  state.syncTimer = setInterval(() => {
    if (!document.hidden && state.cloudMode) {
      syncFromCloud({ isInitial: false });
    }
  }, SYNC_INTERVAL_MS);

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && state.cloudMode) {
      syncFromCloud({ isInitial: false });
    }
  });
}

// === 主题切换 ===
function applyTheme(themeName, notify = false) {
  state.theme = themeName;
  document.documentElement.setAttribute('data-theme', themeName);
  localStorage.setItem(STORAGE_KEYS.THEME, themeName);

  document.querySelectorAll('[data-set-theme]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.setTheme === themeName);
  });

  if (els.posterModal.classList.contains('open') && state.currentPosterPostId) {
    const post = state.posts.find((p) => p.id === state.currentPosterPostId);
    if (post) renderSharePoster(els.posterCanvas, post, state.theme);
  }

  if (notify) {
    const names = {
      zine: '已切换：方案二 · 多巴胺手账拼贴',
      sunset: '已切换：方案一 · 落日玻璃拟态',
      aurora: '已切换：方案三 · 星夜极光暗色'
    };
    showToast(names[themeName]);
  }
}

// === 渲染统计看板 ===
function renderStats() {
  const totalPosts = state.posts.length;
  const totalLikes = state.posts.reduce((acc, p) => acc + p.likes, 0);
  const totalComments = state.posts.reduce((acc, p) => acc + (p.comments?.length || 0), 0);

  els.statTotalPosts.textContent = totalPosts;
  els.statTotalLikes.textContent = totalLikes;
  els.statTotalComments.textContent = totalComments;
}

// === 渲染分类贴纸栏 ===
function renderCategoryPills() {
  const counts = { all: state.posts.length };
  for (const p of state.posts) {
    counts[p.category] = (counts[p.category] || 0) + 1;
  }

  els.categoryPills.innerHTML = Object.values(CATEGORIES)
    .map((cat) => {
      const active = state.activeCategory === cat.id ? 'active' : '';
      const dotHtml = cat.id === 'all'
        ? ''
        : `<span class="cat-dot" style="background:${cat.color};"></span>`;
      return `
        <button type="button" class="cat-pill ${active}" data-cat="${cat.id}" role="tab" aria-selected="${active ? 'true' : 'false'}">
          ${dotHtml}
          <span>${cat.label}</span>
          <span class="cat-count">${counts[cat.id] || 0}</span>
        </button>
      `;
    })
    .join('');
}

// === 获取过滤并排序后的帖子 ===
function getFilteredPosts() {
  const q = state.searchQuery.trim().toLowerCase();

  const list = state.posts.filter((p) => {
    if (state.activeCategory !== 'all' && p.category !== state.activeCategory) {
      return false;
    }
    if (state.sortBy === 'saved' && !state.savedIds.has(p.id)) {
      return false;
    }
    if (q) {
      const haystack = [
        `#${p.id}`,
        p.title,
        p.body,
        p.author,
        ...(p.tags || [])
      ].join(' ').toLowerCase();
      return haystack.includes(q);
    }
    return true;
  });

  if (state.sortBy === 'hot') {
    list.sort((a, b) => b.likes - a.likes || b.createdAt - a.createdAt);
  } else {
    list.sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.createdAt - a.createdAt);
  }

  return list;
}

// === 渲染单张卡片 HTML ===
function renderCardHtml(post, index) {
  const cat = CATEGORIES[post.category] || CATEGORIES.confession;
  const isLiked = state.likedIds.has(post.id);
  const isSaved = state.savedIds.has(post.id);
  const tilt = typeof post.tilt === 'number' ? post.tilt : ((index % 2 === 0 ? -1 : 1) * 1.4);

  const washiHtml = post.washi
    ? `<div class="washi-tape ${post.washiStyle === 'pink' ? 'tape-pink' : ''}" aria-hidden="true"></div>`
    : '';

  const tagsHtml = (post.tags || [])
    .map((tag) => `<button type="button" class="hash-tag" data-filter-tag="${escapeHtml(tag)}">${escapeHtml(tag)}</button>`)
    .join('');

  return `
    <article class="note-card ${post.highlight ? 'is-highlight' : ''} ${post.poetic ? 'is-poetic' : ''}" data-post-id="${post.id}" style="animation-delay:${Math.min(index * 35, 280)}ms;">
      ${washiHtml}
      <div class="note-topbar" style="background:${cat.color};"></div>
      <div class="note-inner">
        <div class="note-header">
          <div class="note-header-left">
            <span class="note-id">#${post.id}</span>
            <span class="sticker-chip sticker-${post.category}" style="--tilt:${tilt}deg;">
              ${cat.emoji} ${cat.label}
            </span>
            ${post.pinned ? '<span class="pin-badge">📌 置顶</span>' : ''}
          </div>
          <span class="note-time">${formatRelativeTime(post.createdAt)}</span>
        </div>

        ${post.title ? `<h3 class="note-title" data-open-detail="${post.id}">${escapeHtml(post.title)}</h3>` : ''}
        <p class="note-body" data-open-detail="${post.id}">${escapeHtml(post.body)}</p>

        ${tagsHtml ? `<div class="note-tags">${tagsHtml}</div>` : ''}

        <div class="note-author-row">
          <span class="author-badge">
            <span class="author-avatar">${escapeHtml(post.avatar || '📝')}</span>
            <span>${escapeHtml(post.author)}</span>
          </span>
          ${post.anonymous ? '<span class="anon-shield">🛡️ 匿名保护</span>' : ''}
        </div>

        <div class="note-footer">
          <div class="footer-left">
            <button type="button" class="action-btn like-btn ${isLiked ? 'liked' : ''}" data-like="${post.id}" aria-label="心动点赞">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="${isLiked ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
              </svg>
              <span>${post.likes}</span>
            </button>

            <button type="button" class="action-btn" data-open-detail="${post.id}" aria-label="查看评论">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
              </svg>
              <span>${post.comments?.length || 0}</span>
            </button>
          </div>

          <div class="footer-right">
            <button type="button" class="action-btn ${isSaved ? 'saved' : ''}" data-save="${post.id}" title="${isSaved ? '取消收藏' : '收藏纸条'}" aria-label="收藏纸条">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="${isSaved ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
              </svg>
            </button>

            <button type="button" class="action-btn" data-share="${post.id}" title="生成分享手账卡片" aria-label="生成分享卡片">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="18" cy="5" r="3"></circle>
                <circle cx="6" cy="12" r="3"></circle>
                <circle cx="18" cy="19" r="3"></circle>
                <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"></line>
                <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"></line>
              </svg>
            </button>

            <button type="button" class="action-btn danger-btn" data-report="${post.id}" title="举报不当内容" aria-label="举报">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"></path>
                <line x1="4" y1="22" x2="4" y2="15"></line>
              </svg>
            </button>
          </div>
        </div>
      </div>
    </article>
  `;
}

// === 渲染整个墙 ===
function renderWall() {
  const posts = getFilteredPosts();
  if (posts.length === 0) {
    els.wallGrid.innerHTML = '';
    els.emptyState.hidden = false;
  } else {
    els.emptyState.hidden = true;
    els.wallGrid.innerHTML = posts.map((post, idx) => renderCardHtml(post, idx)).join('');
  }
  renderStats();
  renderCategoryPills();
}

// === 模态弹窗控制 ===
function openModal(modalEl) {
  modalEl.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeModal(modalEl) {
  modalEl.classList.remove('open');
  const anyOpen = document.querySelector('.modal-backdrop.open');
  if (!anyOpen) {
    document.body.style.overflow = '';
  }
}

// === 渲染发布弹窗分类与快捷标签 ===
function renderPublishHelpers() {
  const cats = Object.values(CATEGORIES).filter((c) => c.id !== 'all');
  els.publishCatGrid.innerHTML = cats
    .map((cat) => `
      <button type="button" class="cat-option ${state.selectedPublishCat === cat.id ? 'selected' : ''}" data-cat="${cat.id}">
        ${cat.emoji} ${cat.label}
      </button>
    `)
    .join('');

  els.quickTagsWrap.innerHTML = QUICK_TAGS
    .map((tag) => `<button type="button" class="quick-tag-btn" data-insert-tag="${tag}">${tag}</button>`)
    .join('');
}

function renderCommentsListHtml(comments = []) {
  if (!comments.length) {
    return '<p style="font-size:13px; color:var(--ink-muted); padding:8px 0 14px;">还没有校友留言，快来抢沙发送祝福或帮顶吧～</p>';
  }
  return comments
    .map((c, idx) => `
      <div class="comment-item">
        <div class="comment-top">
          <span class="comment-author">${escapeHtml(c.author)}</span>
          <span class="comment-floor">${idx + 1}F · ${formatRelativeTime(c.createdAt)}</span>
        </div>
        <p class="comment-text">${escapeHtml(c.text)}</p>
      </div>
    `)
    .join('');
}

function refreshOpenDetailComments(postId) {
  const post = state.posts.find((p) => p.id === postId);
  if (!post) return;
  const listEl = document.getElementById('detailCommentList');
  const countEl = document.getElementById('detailCommentCount');
  if (listEl) listEl.innerHTML = renderCommentsListHtml(post.comments || []);
  if (countEl) countEl.textContent = `💬 校园热评（${post.comments?.length || 0}）`;
}

// === 打开详情与评论弹窗 ===
function openDetailModal(postId) {
  const post = state.posts.find((p) => p.id === postId);
  if (!post) return;
  state.currentDetailPostId = postId;

  const cat = CATEGORIES[post.category] || CATEGORIES.confession;
  els.detailModalTitle.innerHTML = `<span>#${post.id}</span> <span class="sticker-chip sticker-${post.category}">${cat.emoji} ${cat.label}</span>`;

  els.detailModalBody.innerHTML = `
    <div class="detail-card-box">
      ${post.title ? `<h3 class="note-title" style="cursor:default;">${escapeHtml(post.title)}</h3>` : ''}
      <p class="note-body" style="cursor:default; margin-bottom:14px;">${escapeHtml(post.body)}</p>
      <div class="note-author-row" style="margin-bottom:0;">
        <span class="author-badge">
          <span class="author-avatar">${escapeHtml(post.avatar || '📝')}</span>
          <span>${escapeHtml(post.author)}</span>
        </span>
        <span class="note-time">${formatRelativeTime(post.createdAt)} · ♥ ${post.likes} 次心动</span>
      </div>
    </div>

    <div class="comments-heading">
      <span id="detailCommentCount">💬 校园热评（${post.comments?.length || 0}）</span>
      <span class="form-hint">默认匿名发表</span>
    </div>

    <div class="comment-list" id="detailCommentList">
      ${renderCommentsListHtml(post.comments || [])}
    </div>

    <form class="comment-form" id="detailCommentForm">
      <input type="text" id="commentInput" class="input-field" maxlength="160" required placeholder="说点什么祝福或帮捞吧..." />
      <button type="submit" class="btn btn-primary btn-sm">发送</button>
    </form>
  `;

  const form = document.getElementById('detailCommentForm');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = document.getElementById('commentInput');
    const submitBtn = form.querySelector('button[type="submit"]');
    const text = input.value.trim();
    if (!text) return;

    const alias = ANON_ALIASES[Math.floor(Math.random() * ANON_ALIASES.length)];

    if (state.cloudMode) {
      submitBtn.disabled = true;
      try {
        const res = await apiFetch(`/api/posts/${postId}/comments`, {
          method: 'POST',
          body: JSON.stringify({ author: alias.name, text })
        });
        post.comments = post.comments || [];
        post.comments.push(res.comment);
        if (res.version) state.lastVersion = Math.max(state.lastVersion, Number(res.version));
        saveLocalPosts();
        renderWall();
        input.value = '';
        refreshOpenDetailComments(postId);
        showToast('评论已同步到全校热评区 💬');
      } catch (err) {
        showToast(`评论发送失败：${err.message}`);
      } finally {
        submitBtn.disabled = false;
      }
      return;
    }

    post.comments = post.comments || [];
    post.comments.push({
      id: 'c_' + Date.now(),
      author: alias.name,
      text,
      createdAt: Date.now()
    });
    saveLocalPosts();
    renderWall();
    input.value = '';
    refreshOpenDetailComments(postId);
    showToast('评论已贴上热评区 💬');
  });

  openModal(els.detailModal);
}

// === 打开分享海报弹窗 ===
function openPosterModal(postId) {
  const post = state.posts.find((p) => p.id === postId);
  if (!post) return;
  state.currentPosterPostId = postId;
  renderSharePoster(els.posterCanvas, post, state.theme);
  openModal(els.posterModal);
}

// === 事件绑定 ===
function bindEvents() {
  document.querySelectorAll('[data-set-theme]').forEach((btn) => {
    btn.addEventListener('click', () => applyTheme(btn.dataset.setTheme, true));
  });

  document.getElementById('brandHomeBtn').addEventListener('click', (e) => {
    e.preventDefault();
    state.activeCategory = 'all';
    state.sortBy = 'newest';
    state.searchQuery = '';
    els.searchInput.value = '';
    els.searchClearBtn.classList.remove('visible');
    document.querySelectorAll('[data-sort]').forEach((b) => {
      b.classList.toggle('active', b.dataset.sort === 'newest');
    });
    renderWall();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  els.categoryPills.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-cat]');
    if (!btn) return;
    state.activeCategory = btn.dataset.cat;
    renderWall();
  });

  document.querySelectorAll('[data-sort]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.sortBy = btn.dataset.sort;
      document.querySelectorAll('[data-sort]').forEach((b) => b.classList.toggle('active', b === btn));
      renderWall();
    });
  });

  els.searchInput.addEventListener('input', (e) => {
    state.searchQuery = e.target.value;
    els.searchClearBtn.classList.toggle('visible', state.searchQuery.length > 0);
    renderWall();
  });

  els.searchClearBtn.addEventListener('click', () => {
    state.searchQuery = '';
    els.searchInput.value = '';
    els.searchClearBtn.classList.remove('visible');
    els.searchInput.focus();
    renderWall();
  });

  ['openComposeBtn', 'fabComposeBtn', 'emptyComposeBtn'].forEach((id) => {
    const btn = document.getElementById(id);
    if (btn) {
      btn.addEventListener('click', () => {
        renderPublishHelpers();
        openModal(els.publishModal);
        setTimeout(() => els.postBody.focus(), 120);
      });
    }
  });

  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.dataset.closeModal);
      if (target) closeModal(target);
    });
  });

  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal(backdrop);
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal-backdrop.open').forEach((m) => closeModal(m));
    }
  });

  els.publishCatGrid.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-cat]');
    if (!btn) return;
    state.selectedPublishCat = btn.dataset.cat;
    renderPublishHelpers();
  });

  els.quickTagsWrap.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-insert-tag]');
    if (!btn) return;
    const tag = btn.dataset.insertTag;
    if (!els.postBody.value.includes(tag)) {
      const sep = els.postBody.value && !els.postBody.value.endsWith(' ') ? ' ' : '';
      els.postBody.value = (els.postBody.value + sep + tag).slice(0, 300);
      els.charCount.textContent = els.postBody.value.length;
    }
    els.postBody.focus();
  });

  els.postBody.addEventListener('input', () => {
    els.charCount.textContent = els.postBody.value.length;
  });

  els.postAnonymous.addEventListener('change', () => {
    els.customAuthorGroup.hidden = els.postAnonymous.checked;
  });

  // 提交新纸条（云端 D1 优先，失败时提示；本地模式直接写入）
  els.publishForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const rawBody = els.postBody.value.trim();
    if (!rawBody) return;

    const tagMatches = rawBody.match(/#[^\s#]{1,14}/g) || [];
    const cleanBody = rawBody.replace(/#[^\s#]{1,14}/g, '').replace(/\s{2,}/g, ' ').trim() || rawBody;
    const alias = ANON_ALIASES[Math.floor(Math.random() * ANON_ALIASES.length)];
    const isAnon = els.postAnonymous.checked;
    const customName = els.postAuthor.value.trim();
    const author = isAnon || !customName ? alias.name : customName;
    const avatar = isAnon ? alias.avatar : '✨';
    const tags = [...new Set(tagMatches)].slice(0, 4);
    const title = els.postTitle.value.trim();
    const washi = els.postWashi.checked;

    const submitBtn = els.publishForm.querySelector('button[type="submit"]');

    let newPost;
    if (state.cloudMode) {
      submitBtn.disabled = true;
      try {
        const res = await apiFetch('/api/posts', {
          method: 'POST',
          body: JSON.stringify({
            category: state.selectedPublishCat,
            title,
            body: cleanBody,
            tags,
            author,
            avatar,
            anonymous: isAnon,
            washi
          })
        });
        newPost = res.post;
        if (res.version) state.lastVersion = Math.max(state.lastVersion, Number(res.version));
      } catch (err) {
        showToast(`发布失败：${err.message}`);
        submitBtn.disabled = false;
        return;
      } finally {
        submitBtn.disabled = false;
      }
    } else {
      const maxId = state.posts.reduce((m, p) => Math.max(m, p.id), 1052);
      const tiltPool = [-2.0, -1.5, -1.0, 1.0, 1.6, 2.0];
      newPost = {
        id: maxId + 1,
        category: state.selectedPublishCat,
        title,
        body: cleanBody,
        tags,
        author,
        avatar,
        anonymous: isAnon,
        pinned: false,
        washi,
        washiStyle: state.selectedPublishCat === 'seek' ? 'pink' : 'default',
        highlight: false,
        poetic: state.selectedPublishCat === 'confession',
        tilt: tiltPool[Math.floor(Math.random() * tiltPool.length)],
        likes: 1,
        createdAt: Date.now(),
        comments: []
      };
    }

    state.posts.unshift(newPost);
    state.likedIds.add(newPost.id);
    saveLocalPosts();
    saveInteractions();

    state.activeCategory = 'all';
    state.sortBy = 'newest';
    document.querySelectorAll('[data-sort]').forEach((b) => {
      b.classList.toggle('active', b.dataset.sort === 'newest');
    });

    els.publishForm.reset();
    els.charCount.textContent = '0';
    els.customAuthorGroup.hidden = true;
    closeModal(els.publishModal);
    renderWall();
    showToast(`纸条 #${newPost.id} 已成功贴上表白墙 ✨`);
  });

  // 卡片互动事件委托
  els.wallGrid.addEventListener('click', async (e) => {
    const likeBtn = e.target.closest('[data-like]');
    if (likeBtn) {
      const id = Number(likeBtn.dataset.like);
      const post = state.posts.find((p) => p.id === id);
      if (!post) return;

      const wasLiked = state.likedIds.has(id);
      const delta = wasLiked ? -1 : 1;

      if (wasLiked) {
        state.likedIds.delete(id);
        post.likes = Math.max(0, post.likes - 1);
      } else {
        state.likedIds.add(id);
        post.likes += 1;
      }
      saveLocalPosts();
      saveInteractions();

      const isLiked = state.likedIds.has(id);
      likeBtn.classList.toggle('liked', isLiked);
      const svg = likeBtn.querySelector('svg');
      if (svg) svg.setAttribute('fill', isLiked ? 'currentColor' : 'none');
      const span = likeBtn.querySelector('span');
      if (span) span.textContent = post.likes;

      if (isLiked) {
        likeBtn.classList.remove('pulse');
        void likeBtn.offsetWidth;
        likeBtn.classList.add('pulse');
      }
      renderStats();

      if (state.cloudMode) {
        try {
          const res = await apiFetch(`/api/posts/${id}/like`, {
            method: 'POST',
            body: JSON.stringify({ delta })
          });
          post.likes = Number(res.likes);
          if (span) span.textContent = post.likes;
          if (res.version) state.lastVersion = Math.max(state.lastVersion, Number(res.version));
          renderStats();
        } catch { /* keep optimistic state */ }
      }
      return;
    }

    const saveBtn = e.target.closest('[data-save]');
    if (saveBtn) {
      const id = Number(saveBtn.dataset.save);
      if (state.savedIds.has(id)) {
        state.savedIds.delete(id);
        showToast('已取消收藏');
      } else {
        state.savedIds.add(id);
        showToast('已加入我的收藏 ★');
      }
      saveInteractions();
      renderWall();
      return;
    }

    const shareBtn = e.target.closest('[data-share]');
    if (shareBtn) {
      openPosterModal(Number(shareBtn.dataset.share));
      return;
    }

    const reportBtn = e.target.closest('[data-report]');
    if (reportBtn) {
      const id = Number(reportBtn.dataset.report);
      if (state.cloudMode) {
        apiFetch(`/api/posts/${id}/report`, { method: 'POST' }).catch(() => {});
      }
      showToast(`已收到对纸条 #${id} 的反馈，管理员将尽快核查 🛡️`);
      return;
    }

    const tagBtn = e.target.closest('[data-filter-tag]');
    if (tagBtn) {
      const tag = tagBtn.dataset.filterTag;
      state.searchQuery = tag;
      els.searchInput.value = tag;
      els.searchClearBtn.classList.add('visible');
      renderWall();
      showToast(`正在查看话题 ${tag}`);
      return;
    }

    const detailTrigger = e.target.closest('[data-open-detail]');
    if (detailTrigger) {
      openDetailModal(Number(detailTrigger.dataset.openDetail));
    }
  });

  els.downloadPosterBtn.addEventListener('click', () => {
    const link = document.createElement('a');
    link.download = `星海表白墙-${state.currentPosterPostId || 'card'}.png`;
    link.href = els.posterCanvas.toDataURL('image/png');
    link.click();
    showToast('高清手账卡片已开始下载 📸');
  });

  els.copyPostTextBtn.addEventListener('click', async () => {
    const post = state.posts.find((p) => p.id === state.currentPosterPostId);
    if (!post) return;
    const cat = CATEGORIES[post.category] || CATEGORIES.confession;
    const copyStr = `【星海表白墙 #${post.id} · ${cat.label}】\n${post.title ? post.title + '\n' : ''}${post.body}\n—— 来自 ${post.author}`;
    try {
      await navigator.clipboard.writeText(copyStr);
      showToast('纸条文案已复制，快去分享吧 📋');
    } catch {
      showToast('复制成功！');
    }
  });
}

// === 初始化 ===
async function init() {
  loadLocalState();
  applyTheme(state.theme, false);
  renderPublishHelpers();
  bindEvents();
  renderWall();
  await syncFromCloud({ isInitial: true });
  startRealtimeSync();
}

init();
