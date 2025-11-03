# Sora CLI 工具

基于 Sora2 API 的命令行视频生成工具，支持批量生成、断点续传、Web 界面控制、多用户配额管理。

## 功能特点

- ✅ 批量视频生成
- ✅ **Web 服务器模式** 🆕
- ✅ **多用户配额管理** 🆕
- ✅ 美观的圆角界面
- ✅ 实时进度监控（WebSocket）
- ✅ 独立日志文件系统
- ✅ 断点续传支持
- ✅ 多行进度条显示
- ✅ 任务进度跟踪
- ✅ 自动下载视频
- ✅ 时间戳文件命名
- ✅ 连续模式支持

## 🎯 多用户配额管理（新功能）

支持多用户独立配额管理，每个用户有独立的每日使用限额：

- ✅ 多密码认证系统
- ✅ 独立每日配额
- ✅ 实时配额显示
- ✅ 自动配额扣除
- ✅ 管理员监控面板
- ✅ 自动数据清理

**快速开始：** 查看 [快速开始指南](docs/QUICKSTART_QUOTA.md)  
**完整文档：** 查看 [配额系统文档](docs/QUOTA_SYSTEM.md)

## 安装

```bash
# 1. 安装依赖
npm install

# 2. 复制配置文件
cp config.example.json config.json

# 3. 编辑 config.json，填入你的 API Key
# 注意：请替换 "sk-your-api-key-here" 为你的真实 API Key
```

**⚠️ 重要：** 首次使用前必须配置 `config.json`：
- 将 `apiKey` 替换为你的真实 API Key
- 根据需要修改 `passwords` 配置（多用户配额管理）
- 其他参数可保持默认值

## 使用模式

### 🌐 Web 服务器模式（推荐）

#### 方式1: 直接启动（开发模式）

```bash
# 启动服务器（默认端口 3000）
npm run server

# 或
node server/index.js
```

#### 方式2: PM2 进程管理（生产模式）

**推荐用于生产环境，提供进程守护、自动重启、日志管理等功能。**

```bash
# 1. 安装 PM2（如果还没安装）
npm install

# 2. 启动服务
npm run pm2:start

# 3. 查看状态
npm run pm2:status

# 4. 查看日志
npm run pm2:logs

# 5. 停止服务
npm run pm2:stop

# 6. 重启服务
npm run pm2:restart

# 7. 删除服务
npm run pm2:delete

# 8. 监控面板
npm run pm2:monit
```

**PM2 特性：**
- ✅ 自动重启（崩溃恢复）
- ✅ 日志管理（自动切割）
- ✅ 内存监控（超过1G自动重启）
- ✅ 开机自启动
- ✅ 负载均衡
- ✅ 实时监控

访问 `http://localhost:3000`

**功能**:
- ✅ 可视化配置界面（设置按钮弹窗）
- ✅ 实时进度监控
- ✅ 任务历史查看
- ✅ 一键恢复任务
- ✅ 图片上传预览
- ✅ **视频预览和下载** 🆕
- ✅ **任务详情查看** 🆕
- ✅ 响应式设计

**新功能**:
- 🎬 点击任务卡片查看详情
- 👁️ 在线视频预览（浏览器播放）
- ⬇️ 一键下载视频文件
- 📁 按任务创建独立文件夹

### 💻 命令行模式

传统命令行操作：

```bash
# 开始生成
node index.js start

# 查看日志
node index.js list

# 恢复任务
node index.js resume -l logs/xxx.json
```

## 配置

编辑 `config.json` 文件:

```json
{
  "apiKey": "your-api-key-here",          // Sora API 密钥
  "apiHost": "https://grsai.dakka.com.cn", // API 地址
  "uploadHost": "https://api.grsai.com",   // 图片上传地址
  "authorization": "your-jwt-token",       // 上传授权 token (可选)
  "downloadDir": "./downloads",            // 下载目录
  "continuousMode": false,                 // 连续模式 (默认 false)
  "videos": [                              // 视频配置列表
    {
      "prompt": "描述文字",
      "url": "",                            // 可选：在线图片 URL
      "localImagePath": "",                 // 可选：本地图片路径
      "aspectRatio": "16:9",               // 16:9 或 9:16
      "duration": 10,                       // 10 或 15 秒
      "size": "small",                      // small 或 large
      "count": 3                            // 可选：生成数量，默认 1
    }
  ],
  "batchSize": 3,                          // 并发任务数 (连续模式下无效)
  "retryLimit": 3,                         // 重试次数
  "pollInterval": 5000                     // 轮询间隔(毫秒)
}
```

## 使用方法

### 连续模式（新功能）🎬

连续模式用于生成连贯的视频序列，每个视频自动使用前一个视频的**最后一帧**作为参考图：

**特点**:
- ✅ 串行生成，禁用并行
- ✅ 自动截取最后一帧
- ✅ 自动上传并使用
- ✅ Prompt 自动添加"接着图片继续生成"

**配置示例**:
```json
{
  "continuousMode": true,
  "videos": [
    {
      "prompt": "一只橘猫走进厨房"
    },
    {
      "prompt": "橘猫开始准备食材"
    },
    {
      "prompt": "橘猫熟练地切菜做饭"
    },
    {
      "prompt": "橘猫品尝美食"
    }
  ]
}
```

**执行流程**:
1. 生成第1个视频（无参考图）
2. 截取第1个视频最后一帧 → 上传
3. 生成第2个视频（使用第1个的最后一帧）
4. 截取第2个视频最后一帧 → 上传
5. 生成第3个视频（使用第2个的最后一帧）
6. ...依此类推

**使用方法**:
```bash
# 使用连续模式配置
node index.js start -c config.continuous.json
```

### 图片提示词自动处理

工具会根据是否使用参考图自动处理 prompt：

| 模式 | 使用图片 | Prompt 自动添加 |
|------|---------|----------------|
| 普通模式 | ✅ | "不要以图片作为开头。{原prompt}" |
| 连续模式 | ✅ | "接着图片继续生成。{原prompt}" |
| 不使用图片 | ❌ | {原prompt} |

### 图片上传功能

支持三种方式使用参考图片：

1. **在线图片URL**（无需上传）
```json
{
  "url": "https://example.com/image.jpg",
  "localImagePath": ""
}
```

2. **本地图片自动上传**（需配置 authorization）
```json
{
  "url": "",
  "localImagePath": "D:/images/reference.jpg"
}
```

3. **不使用参考图片**
```json
{
  "url": "",
  "localImagePath": ""
}
```

**注意**: 使用本地图片需要在配置中添加 `authorization` (JWT token)，可从浏览器开发者工具中获取。

### 批量生成功能

使用 `count` 参数可以将单个配置批量生成多个视频：

```json
{
  "videos": [
    {
      "prompt": "A cute cat playing",
      "count": 5  // 将生成 5 个相同配置的视频
    }
  ]
}
```

### 开始生成任务

每次执行会自动创建新的日志文件：

```bash
node index.js start

# 或指定配置文件
node index.js start -c /path/to/config.json
```

### 列出所有日志文件

```bash
node index.js list
```

输出示例：
```
📂 可用日志文件:

1. task_20241101_143052.json
   创建时间: 2024/11/1 14:30:52
   任务状态: ⏳ 未完成 (总:10 完成:3 失败:0 待处理:7)

2. task_20241101_120530.json
   创建时间: 2024/11/1 12:05:30
   任务状态: ✅ 已完成 (总:5 完成:5 失败:0 待处理:0)
```

### 恢复未完成任务

必须指定日志文件：

```bash
node index.js resume -l logs/task_20241101_143052.json
```

### 查看任务状态

```bash
# 查看指定日志文件状态
node index.js status -l logs/task_20241101_143052.json
```

### 清理已完成任务

从日志文件中移除已完成的任务记录：

```bash
node index.js clean -l logs/task_20241101_143052.json
```

### 删除日志文件

```bash
node index.js delete -l logs/task_20241101_143052.json
```

## 工作流程

1. **创建任务**: 根据配置文件中的 `videos` 数组创建任务
2. **生成日志**: 自动创建 `logs/task_YYYYMMDD_HHMMSS.json`
3. **批量处理**: 按 `batchSize` 并发执行任务
4. **实时进度**: 多行进度条显示，每个任务独立一行
5. **轮询结果**: 每隔 `pollInterval` 检查任务状态
6. **自动下载**: 任务完成后自动下载到 `downloadDir`
7. **智能命名**: 使用下载时间命名 `YYYYMMDD_HHMMSS.mp4`
8. **状态保存**: 所有状态保存在独立日志文件中

## 日志文件系统

### 目录结构

```
sora-cli/
├── logs/                          # 日志文件夹
│   ├── task_20241101_143052.json # 任务日志
│   ├── task_20241101_120530.json
│   └── ...
├── downloads/                     # 下载文件夹
│   ├── 20241101_143052.mp4
│   ├── 20241101_143053_copy1.mp4
│   └── ...
└── config.json                    # 配置文件
```

### 日志文件格式

`logs/task_20241101_143052.json`:

```json
{
  "createdAt": "2024-11-01T06:30:52.123Z",
  "updatedAt": "2024-11-01T06:35:20.456Z",
  "logFile": "logs/task_20241101_143052.json",
  "tasks": [
    {
      "id": "task-id-xxx",
      "index": 0,
      "copyIndex": 1,
      "totalCopies": 3,
      "prompt": "A cute cat...",
      "status": "completed",
      "progress": 100,
      "videoUrl": "https://...",
      "localPath": "./downloads/20241101_143052_copy1.mp4",
      "createdAt": "2024-11-01T06:30:52.123Z",
      "completedAt": "2024-11-01T06:35:20.456Z"
    }
  ],
  "completed": 1,
  "failed": 0
}
```

## 文件命名规则

下载的视频文件使用时间戳命名，格式为 `YYYYMMDD_HHMMSS.mp4`:

- 单个视频: `20241101_143052.mp4`
- 批量视频: `20241101_143052_copy1.mp4`, `20241101_143053_copy2.mp4`

## 并行进度显示

使用多行进度条，每个任务固定一行，清晰展示进度:

```
🚀 开始批量生成任务

📋 总任务数: 5 (来自 2 个配置)
⚡ 并发数: 3

[1](1/3)     |████████████████████████      | 80% | succeeded
[2](2/3)     |██████████████                | 50% | running
[3](3/3)     |███████                       | 25% | running
[4]          |███████████████████████████   | 90% | succeeded
[5]          |█████                         | 15% | running
```

## 断点续传

- 每次执行生成独立的日志文件
- 程序中断后使用 `resume -l` 指定日志文件继续
- 已完成的任务不会重复执行
- 使用 `list` 查看所有可恢复的任务

## 常用操作流程

### 1. 新建任务

```bash
# 编辑 config.json 配置视频参数
node index.js start

# 输出: 📝 创建新日志文件: logs/task_20241101_143052.json
```

### 2. 任务中断后恢复

```bash
# 先查看有哪些未完成的任务
node index.js list

# 恢复指定任务
node index.js resume -l logs/task_20241101_143052.json
```

### 3. 查看历史任务

```bash
# 查看所有日志
node index.js list

# 查看具体任务详情
node index.js status -l logs/task_20241101_143052.json
```

### 4. 清理日志

```bash
# 清理日志中已完成的任务记录
node index.js clean -l logs/task_20241101_143052.json

# 删除整个日志文件
node index.js delete -l logs/task_20241101_143052.json
```

## 注意事项

- API Key 需要有足够的积分
- 视频 URL 有效期为 2 小时，请及时下载
- 每次 `start` 都会创建新日志文件
- `resume` 必须指定日志文件路径
- 日志文件会自动保存在 `logs/` 目录
- 定期清理不需要的日志文件

## License

MIT
