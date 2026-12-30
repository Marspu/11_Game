# 🎮 11_Game - 小游戏合集

精选网页小游戏合集，无需下载，打开即玩！

## 🎯 游戏列表

| 游戏 | 描述 | 入口 |
|------|------|------|
| 🎨 颜色魔法学院 | 探索颜色混合的奥秘，学习光的魔法和颜料的魔法 | [color_mixing/](color_mixing/index.html) |
| 🎹 键盘钢琴 | 用键盘弹奏美妙的音乐，支持自由弹奏和跟随演奏 | [piano/](piano/index.html) |
| ✨ 沙画艺术（保留原入口） | 小马宝莉主题沙画创作，多种沙画效果 | [sand_art/](sand_art/index.html) |
| 🌙 月球观测台 | 真实三维月相运行模型：Meeus 天文算法 + three.js，实时月龄/地月距离、时间旅行、太空视角 | [moon_phases/](moon_phases/index.html) |

| 🧮 数学小冒险 | 跟小松鼠在森林里边走边算 | [math_adventure/](math_adventure/index.html) |
| 🦁 动物乐园 | 找到动物朋友并送它们回家 | [animal_park/](animal_park/index.html) |
| 🦜 鹦鹉数学迷宫 | 五个越来越复杂的迷宫；答对个位数加减法打开数学门 | [parrot_maze/](parrot_maze/index.html) |

| 🏃 小小跑酷家 | 跳过箱子、低头躲树枝，挑战五个跑酷关卡 | [little_runner/](little_runner/index.html) |

| 🐱 小猫的飞行旅行 | 带上便当和装备坐飞机探索十三个地方，收集二十六张明信片与礼物 | [travel_kitty/](travel_kitty/index.html) |

| ✈️ 小猫飞行员 · 天空大冒险 | 驾驶飞机发射星星，挑战五关坏猫小队与大队长 | [kitty_sky_patrol/](kitty_sky_patrol/index.html) |

| 🦜🐧 小鹦鹉和小企鹅的旅行 | 一起探索七个旅行地点、寻找星星和收集合照 | [bird_buddies/](bird_buddies/index.html) |

| 🦜🐧🐉 三个好朋友的飞龙旅行 | 三位伙伴飞行、探索七个新地理地点、回答问题并收集团队合照 | [dragon_friends/](dragon_friends/index.html) |

| 💎 三伙伴 · 世界寻宝旅行 | 切换领队移动、寻找宝石，探索七个新地点 | [world_treasure/](world_treasure/index.html) |

| 🐱🌍 小猫的世界地图闯关 | 七关四十二题，认识大洲、海洋、国家、首都、名胜、板块，支持互动地图和自动存档 | [kitty_world_map/](kitty_world_map/index.html) |

| 🐉🐧 小龙大战企鹅 | 五关冰火飞行挑战，融化企鹅冰晶、躲雪球、收集星星 | [dragon_penguin/](dragon_penguin/index.html) |

## 🚀 快速开始

### 本地运行

```bash
# 使用 Python 内置 HTTP 服务器
python3 -m http.server 8080

# 或使用 Node.js
npx serve .
```

然后在浏览器中访问 `http://localhost:8080`

### 部署到 Cloudflare Pages（推荐）

#### 方式一：通过 Cloudflare Dashboard

1. 登录 [Cloudflare Dashboard](https://dash.cloudflare.com/)
2. 选择 **Pages** → **创建项目**
3. 连接 GitHub 仓库 `marspu/11_Game`
4. 设置构建配置：
   - **框架预设**: 无（纯静态站点）
   - **构建输出目录**: `.`
   - **自定义域名**: `11.marspu.top`
5. 点击 **保存并部署**

#### 方式二：通过 Wrangler CLI

```bash
# 安装 Wrangler CLI
npm install -g wrangler

# 登录 Cloudflare
wrangler login

# 部署到 Cloudflare Pages
wrangler pages deploy 11_Game --project-name=11-game
```

### 访问地址

- **Cloudflare Pages**: https://11-game.pages.dev
- **自定义域名**: https://11.marspu.top

## 📁 项目结构

```
11_Game/
├── index.html          # 首页（游戏选择器）
├── _routes.json        # Cloudflare Pages 路由配置
├── wrangler.toml       # Cloudflare Pages 配置文件
├── color_mixing/       # 颜色魔法学院
│   ├── index.html
│   ├── styles.css
│   └── script.js
├── piano/              # 键盘钢琴
│   ├── index.html
│   ├── styles.css
│   └── script.js
├── sand_art/           # 沙画艺术
│   ├── index.html
│   ├── styles.css
│   └── script.js
└── moon_phases/        # 月球观测台(3D 真实月相模型)
    ├── index.html
    ├── styles.css
    └── script.js
```

## 🌐 访问地址

- **本地**: http://localhost:8080
- **Cloudflare Pages**: https://11-game.pages.dev
- **自定义域名**: https://11.marspu.top

## 🛠️ 技术栈

- **前端**: 纯 HTML5 + CSS3 + JavaScript
- **部署**: Cloudflare Pages（静态托管）
- **域名**: marspu.top

## 📝 开发说明

每个游戏都是独立的 HTML 页面，可以直接在浏览器中打开运行。

### 颜色魔法学院
- 支持加色混合（光的魔法）和减色混合（颜料的魔法）
- 自由混合实验室，支持多种颜色混合
- 颜色轮和小测验功能

### 键盘钢琴
- 键盘映射：白键 A S D F G H J K L，黑键 W E T Y U O P
- 内置多首经典曲目
- 支持自由弹奏和跟随演奏模式

### 沙画艺术
- 小马宝莉主题
- 多种沙画效果（普通、闪亮、彩虹、发光、像素、水彩）
- 预设图案和自定义颜色

### 月球观测台
- three.js 三维月球,真实 NASA 月面纹理
- Meeus《Astronomical Algorithms》简化天文算法:任意日期的月相、月龄、照亮比、地月距离、视直径(误差分钟级)
- 地球视角(今晚的月亮)与太空视角(日地月轨道运行,可拖动旋转)
- 时间机器:实时/加速播放、日期跳转、一键穿越到新月/上弦/满月/下弦
- 月相月历:每天的小月亮均由真实数据计算,支持穿越
