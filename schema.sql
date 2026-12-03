-- ==========================================================================
-- 星海表白墙 (Campus Confession Wall) — Cloudflare D1 (SQLite) 数据库表结构
-- 执行方式：
--   npx wrangler d1 execute campus-wall-db --remote --file=./schema.sql
-- ==========================================================================

CREATE TABLE IF NOT EXISTS posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category TEXT NOT NULL CHECK(category IN ('confession', 'seek', 'daily')),
  title TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  tags TEXT NOT NULL DEFAULT '[]',
  author TEXT NOT NULL,
  avatar TEXT NOT NULL DEFAULT '📝',
  anonymous INTEGER NOT NULL DEFAULT 1,
  pinned INTEGER NOT NULL DEFAULT 0,
  washi INTEGER NOT NULL DEFAULT 1,
  washi_style TEXT NOT NULL DEFAULT 'default',
  highlight INTEGER NOT NULL DEFAULT 0,
  poetic INTEGER NOT NULL DEFAULT 0,
  tilt REAL NOT NULL DEFAULT 0,
  likes INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS comments (
  id TEXT PRIMARY KEY,
  post_id INTEGER NOT NULL,
  author TEXT NOT NULL,
  text TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_posts_created ON posts(pinned DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_posts_updated ON posts(updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_comments_post ON comments(post_id, created_at ASC);

-- 初始精选示例数据（使用 INSERT OR IGNORE 保证可重复安全执行）
INSERT OR IGNORE INTO posts (id, category, title, body, tags, author, avatar, anonymous, pinned, washi, washi_style, highlight, poetic, tilt, likes, created_at, updated_at) VALUES
(1052, 'confession', '给图书馆四楼靠窗穿米白卫衣的你', '连续三个周四的傍晚都坐在你斜对面。你每次演算高数卡壳时都会轻轻转笔，然后叹一口气喝半口乌龙茶。
今天夕阳刚好斜照在你的草稿纸上，我其实没看进一行单词，满脑子都在想：下次能不能借你一块橡皮，顺便认识一下你呀？', '["#图书馆心动","#暗恋记录","#周四晚霞"]', '匿名的橘子汽水', '🍊', 1, 1, 1, 'default', 0, 1, -1.8, 186, 1796260000000, 1796260000000),
(1051, 'seek', '急捞！昨晚在西操场借我伞的酷姐姐', '昨晚 9 点突然下大雨，我在西操场看台躲雨快冻僵了，你顺手把一把透明长柄伞递给我，说“我宿舍就在对面楼，伞你先拿去用吧”，还没来得及问你联系方式你就跑进雨里了！
伞柄上挂着一只小黄鸭挂件，求捞！请你喝两杯奶茶还伞！', '["#急捞","#借伞奇缘","#西操场"]', '三教避雨的猫', '🐱', 1, 1, 1, 'pink', 1, 0, 1.6, 142, 1796258000000, 1796258000000),
(1050, 'daily', '二食堂二楼麻辣烫阿姨今天手不抖了！', '宣布一个重大好消息：二食堂二楼右边数第二个窗口，阿姨今天给我盛了满满一大勺麻酱还额外送了两颗鱼丸，笑着说“看你背着大画板肯定饿坏了”。
一瞬间觉得赶了一周作业的疲惫全被治愈了，大家快去冲！', '["#二食堂","#校园日常","#被治愈瞬间"]', '美院熬夜画图人', '🎨', 0, 0, 0, 'default', 0, 0, -1.1, 94, 1796255000000, 1796255000000),
(1047, 'confession', '吉他社路演唱《晴天》的主唱！', '周五晚上在银杏大道灯光下听完你唱完整首《晴天》，风吹得落叶一直在飘，你的声音比秋天还要温柔。
当时站在人群第三排不敢上去要微信，如果你能刷到这条，我可以先预约你下一场演出的头号观众吗？', '["#银杏大道","#吉他社","#心动瞬间"]', '操场第三圈晚风', '🌬️', 1, 0, 1, 'default', 0, 0, 1.3, 129, 1796245000000, 1796245000000),
(1046, 'daily', '实验楼门口的三花猫“奶酪”又胖了一圈', '今天路过实验楼，发现“奶酪”正四脚朝天躺在暖气管道旁边晒太阳，摸它下巴还会发出拖拉机一样的呼噜声。
友情提示：猫猫已经够圆润啦，大家撸猫可以，尽量别再喂火腿肠咯～', '["#校园猫咪","#奶酪近况","#云吸猫"]', '猫协巡逻员', '🐾', 0, 0, 0, 'default', 0, 0, -2.0, 115, 1796238000000, 1796238000000),
(1045, 'seek', '捞一位今天下午在咖啡店帮我捡校园卡的同学', '下午三点半在湖畔咖啡馆买冰美式，校园卡从口袋滑出来掉在地上我完全没察觉，你一路小跑追到湖边桥头还给我，我紧张得只说了句“谢谢”就同手同脚走掉了……
你戴着银色细框眼镜，背着黑色帆布包，真的很想认真请你喝杯咖啡！', '["#急捞","#校园卡","#湖畔咖啡"]', '自动贩卖机常客', '🥤', 1, 0, 0, 'default', 0, 0, 1.5, 76, 1796232000000, 1796232000000);

INSERT OR IGNORE INTO comments (id, post_id, author, text, created_at) VALUES
('c1', 1052, '四楼管理员路过', '啊啊啊太纯爱了！下周四我帮你占隔壁座！', 1796260300000),
('c2', 1052, '乌龙茶本人？', '等一下……周四傍晚、米白卫衣、东方树叶乌龙茶，是我室友吗？！已转发宿舍群！', 1796260600000),
('c3', 1051, '热心同学', '小黄鸭挂件辨识度超高，帮顶上去！', 1796259000000),
('c4', 1050, '干饭先锋', '这就下楼排队，希望阿姨别只对画画的同学温柔哈哈哈', 1796256500000),
('c9', 1047, '吉他社副社', '帮主唱收到啦！他下周五晚上七点还有一场不插电，前排留位！', 1796248000000);
