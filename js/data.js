/* ==========================================================================
   学校表白墙 — 分类映射与初始校园内容数据
   严格遵循《3-01 设计风格指南》第五节 5.2 色相映射与视觉克制规范
   ========================================================================== */

export const CATEGORIES = {
  all: {
    id: 'all',
    label: '全部纸条',
    color: '#1E1E24',
    textColor: '#FFFFFF',
    emoji: '📌'
  },
  confession: {
    id: 'confession',
    label: '心动表白',
    color: '#FF4D6D',
    textColor: '#FFFFFF',
    emoji: '💌'
  },
  seek: {
    id: 'seek',
    label: '寻人捞人',
    color: '#FFD166',
    textColor: '#1E1E24',
    emoji: '🔦'
  },
  daily: {
    id: 'daily',
    label: '校园日常',
    color: '#06D6A0',
    textColor: '#1E1E24',
    emoji: '🌿'
  }
};

export const QUICK_TAGS = [
  '#图书馆心动',
  '#操场晚霞',
  '#急捞',
  '#二食堂',
  '#校园偶遇',
  '#自习室',
  '#校园猫咪',
  '#期末上岸'
];

export const ANON_ALIASES = [
  { name: '匿名的橘子汽水', avatar: '🍊' },
  { name: '三教避雨的猫', avatar: '🐱' },
  { name: '四楼靠窗的耳机', avatar: '🎧' },
  { name: '操场第三圈晚风', avatar: '🌬️' },
  { name: '不愿透露姓名的早八人', avatar: '☕' },
  { name: '自动贩卖机常客', avatar: '🥤' },
  { name: '月亮邮局寄信员', avatar: '📮' },
  { name: '教学楼下的便利贴', avatar: '📝' }
];

// 初始精选内容（仅 1 张采用 highlight 黄底便签，占比 16.7% ≤ 20%，严格遵守视觉克制红线）
export const SEED_POSTS = [
  {
    id: 1052,
    category: 'confession',
    title: '给图书馆四楼靠窗穿米白卫衣的你',
    body: '连续三个周四的傍晚都坐在你斜对面。你每次演算高数卡壳时都会轻轻转笔，然后叹一口气喝半口乌龙茶。\n今天夕阳刚好斜照在你的草稿纸上，我其实没看进一行单词，满脑子都在想：下次能不能借你一块橡皮，顺便认识一下你呀？',
    tags: ['#图书馆心动', '#暗恋记录', '#周四晚霞'],
    author: '匿名的橘子汽水',
    avatar: '🍊',
    anonymous: true,
    pinned: true,
    washi: true,
    washiStyle: 'default',
    highlight: false,
    poetic: true,
    tilt: -1.8,
    likes: 186,
    createdAt: Date.now() - 1000 * 60 * 18,
    comments: [
      { id: 'c1', author: '四楼管理员路过', text: '啊啊啊太纯爱了！下周四我帮你占隔壁座！', createdAt: Date.now() - 1000 * 60 * 12 },
      { id: 'c2', author: '乌龙茶本人？', text: '等一下……周四傍晚、米白卫衣、东方树叶乌龙茶，是我室友吗？！已转发宿舍群！', createdAt: Date.now() - 1000 * 60 * 6 }
    ]
  },
  {
    id: 1051,
    category: 'seek',
    title: '急捞！昨晚在西操场借我伞的酷姐姐',
    body: '昨晚 9 点突然下大雨，我在西操场看台躲雨快冻僵了，你顺手把一把透明长柄伞递给我，说“我宿舍就在对面楼，伞你先拿去用吧”，还没来得及问你联系方式你就跑进雨里了！\n伞柄上挂着一只小黄鸭挂件，求捞！请你喝两杯奶茶还伞！',
    tags: ['#急捞', '#借伞奇缘', '#西操场'],
    author: '三教避雨的猫',
    avatar: '🐱',
    anonymous: true,
    pinned: true,
    washi: true,
    washiStyle: 'pink',
    highlight: true,
    poetic: false,
    tilt: 1.6,
    likes: 142,
    createdAt: Date.now() - 1000 * 60 * 47,
    comments: [
      { id: 'c3', author: '热心同学', text: '小黄鸭挂件辨识度超高，帮顶上去！', createdAt: Date.now() - 1000 * 60 * 25 }
    ]
  },
  {
    id: 1050,
    category: 'daily',
    title: '二食堂二楼麻辣烫阿姨今天手不抖了！',
    body: '宣布一个重大好消息：二食堂二楼右边数第二个窗口，阿姨今天给我盛了满满一大勺麻酱还额外送了两颗鱼丸，笑着说“看你背着大画板肯定饿坏了”。\n一瞬间觉得赶了一周作业的疲惫全被治愈了，大家快去冲！',
    tags: ['#二食堂', '#校园日常', '#被治愈瞬间'],
    author: '美院熬夜画图人',
    avatar: '🎨',
    anonymous: false,
    pinned: false,
    washi: false,
    washiStyle: 'default',
    highlight: false,
    poetic: false,
    tilt: -1.1,
    likes: 94,
    createdAt: Date.now() - 1000 * 60 * 95,
    comments: [
      { id: 'c4', author: '干饭先锋', text: '这就下楼排队，希望阿姨别只对画画的同学温柔哈哈哈', createdAt: Date.now() - 1000 * 60 * 60 }
    ]
  },
  {
    id: 1047,
    category: 'confession',
    title: '吉他社路演唱《晴天》的主唱！',
    body: '周五晚上在银杏大道灯光下听完你唱完整首《晴天》，风吹得落叶一直在飘，你的声音比秋天还要温柔。\n当时站在人群第三排不敢上去要微信，如果你能刷到这条，我可以先预约你下一场演出的头号观众吗？',
    tags: ['#银杏大道', '#吉他社', '#心动瞬间'],
    author: '操场第三圈晚风',
    avatar: '🌬️',
    anonymous: true,
    pinned: false,
    washi: true,
    washiStyle: 'default',
    highlight: false,
    poetic: false,
    tilt: 1.3,
    likes: 129,
    createdAt: Date.now() - 1000 * 60 * 310,
    comments: [
      { id: 'c9', author: '吉他社副社', text: '帮主唱收到啦！他下周五晚上七点还有一场不插电，前排留位！', createdAt: Date.now() - 1000 * 60 * 240 }
    ]
  },
  {
    id: 1046,
    category: 'daily',
    title: '实验楼门口的三花猫“奶酪”又胖了一圈',
    body: '今天路过实验楼，发现“奶酪”正四脚朝天躺在暖气管道旁边晒太阳，摸它下巴还会发出拖拉机一样的呼噜声。\n友情提示：猫猫已经够圆润啦，大家撸猫可以，尽量别再喂火腿肠咯～',
    tags: ['#校园猫咪', '#奶酪近况', '#云吸猫'],
    author: '猫协巡逻员',
    avatar: '🐾',
    anonymous: false,
    pinned: false,
    washi: false,
    washiStyle: 'default',
    highlight: false,
    poetic: false,
    tilt: -2.0,
    likes: 115,
    createdAt: Date.now() - 1000 * 60 * 420,
    comments: []
  },
  {
    id: 1045,
    category: 'seek',
    title: '捞一位今天下午在咖啡店帮我捡校园卡的同学',
    body: '下午三点半在湖畔咖啡馆买冰美式，校园卡从口袋滑出来掉在地上我完全没察觉，你一路小跑追到湖边桥头还给我，我紧张得只说了句“谢谢”就同手同脚走掉了……\n你戴着银色细框眼镜，背着黑色帆布包，真的很想认真请你喝杯咖啡！',
    tags: ['#急捞', '#校园卡', '#湖畔咖啡'],
    author: '自动贩卖机常客',
    avatar: '🥤',
    anonymous: true,
    pinned: false,
    washi: false,
    washiStyle: 'default',
    highlight: false,
    poetic: false,
    tilt: 1.5,
    likes: 76,
    createdAt: Date.now() - 1000 * 60 * 520,
    comments: []
  }
];
