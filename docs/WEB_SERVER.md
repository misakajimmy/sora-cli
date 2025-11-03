# Web 服务器模式使用指南

## 什么是 Web 服务器模式？

Web 服务器模式提供美观的可视化界面，让你在浏览器中轻松管理视频生成任务。

## 特点

- ✅ **美观的圆角设计**: 现代化 UI，流畅动画
- ✅ **实时进度**: WebSocket 推送实时进度
- ✅ **可视化配置**: 无需编辑 JSON 文件
- ✅ **任务历史**: 查看所有历史任务
- ✅ **一键操作**: 开始、暂停、恢复任务
- ✅ **响应式设计**: 支持各种屏幕尺寸

## 启动服务器

### 方法 1: 使用脚本

```bash
# Windows
start-server.bat

# 自动启动并打开浏览器
```

### 方法 2: 命令行

```bash
# 默认端口 3000
node index.js server

# 自定义端口
node index.js server -p 8080
```

### 方法 3: npm 脚本

在 `package.json` 中添加:

```json
{
  "scripts": {
    "server": "node index.js server",
    "dev": "node index.js server -p 3000"
  }
}
```

然后运行:

```bash
npm run server
```

## 访问界面

启动成功后，在浏览器中访问:

```
http://localhost:3000
```

如果使用自定义端口:

```
http://localhost:8080
```

## 界面说明

### 配置设置卡片

**API Key**: 必填，你的 Sora API 密钥

**Authorization Token**: 可选，用于图片上传

**并发数**: 1-10，同时生成的视频数量

**轮询间隔**: 检查任务状态的时间间隔（毫秒）

**连续模式**: 开关，启用连续视频生成

### 视频配置卡片

**提示词**: 描述你想要的视频内容

**宽高比**: 
- 16:9 (横屏，适合电脑)
- 9:16 (竖屏，适合手机)

**时长**: 10秒 或 15秒

**画质**: 
- 标清 (small) - 更快
- 高清 (large) - 更清晰

**生成数量**: 1-10，批量生成相同配置

**参考图片**: 可选，上传本地图片作为参考

### 生成进度卡片

实时显示每个任务的:
- 任务标识
- 进度百分比
- 当前状态
- 进度条动画

### 任务日志卡片

显示所有历史任务:
- 任务文件名
- 创建时间
- 完成统计
- 点击可查看详情或恢复

## 操作流程

### 1. 配置 API

1. 输入你的 API Key
2. （可选）输入 Authorization Token
3. 点击"加载配置"读取现有配置
4. 调整并发数和轮询间隔
5. 点击"保存配置"

### 2. 创建任务

1. 在"提示词"框输入视频描述
2. 选择宽高比、时长、画质
3. 设置生成数量
4. （可选）上传参考图片
5. 点击"🚀 开始生成"

### 3. 监控进度

- 在"生成进度"卡片查看实时进度
- 进度条自动更新
- 状态显示: pending → running → succeeded/failed

### 4. 查看历史

- 在"任务日志"卡片查看所有任务
- 点击任务可查看详情
- 未完成的任务可一键恢复

## 实时通信

### WebSocket 连接

服务器使用 WebSocket 推送实时进度:

```javascript
// 自动连接
ws://localhost:3000

// 消息类型
{
  type: 'progress',  // 进度更新
  taskIndex: 0,      // 任务索引
  progress: 50,      // 进度百分比
  status: 'running'  // 状态
}

{
  type: 'complete',  // 任务完成
  message: '...'
}

{
  type: 'error',     // 错误
  message: '...'
}
```

### 断线重连

- 自动检测连接状态
- 断线后 5 秒自动重连
- 无需手动刷新

## API 接口

### GET /api/config

获取当前配置

**响应**:
```json
{
  "apiKey": "...",
  "authorization": "...",
  "batchSize": 3,
  "continuousMode": false
}
```

### POST /api/config

保存配置

**请求体**:
```json
{
  "apiKey": "...",
  "videos": []
}
```

### POST /api/start

开始生成任务

**响应**:
```json
{
  "success": true,
  "message": "任务已开始"
}
```

### GET /api/logs

获取所有日志文件

**响应**:
```json
[
  {
    "filename": "task_20241103_143052.json",
    "createdAt": "2024-11-03T06:30:52.123Z",
    "total": 10,
    "completed": 5,
    "failed": 0
  }
]
```

### GET /api/logs/:filename

获取日志详情

### POST /api/resume/:filename

恢复指定任务

### POST /api/upload

上传图片

**请求**: multipart/form-data

**响应**:
```json
{
  "success": true,
  "path": "uploads/xxx.jpg",
  "filename": "image.jpg"
}
```

## 高级配置

### 自定义端口

```bash
# 环境变量
PORT=8080 node index.js server

# 命令行参数
node index.js server -p 8080
```

### 后台运行

#### Windows

使用 `start`:
```batch
start /B node index.js server
```

#### Linux/Mac

使用 `pm2`:
```bash
npm install -g pm2
pm2 start "node index.js server" --name sora-cli
pm2 save
```

### 反向代理

使用 Nginx:

```nginx
server {
  listen 80;
  server_name sora.example.com;

  location / {
    proxy_pass http://localhost:3000;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection 'upgrade';
    proxy_set_header Host $host;
    proxy_cache_bypass $http_upgrade;
  }

  # WebSocket 支持
  location /ws {
    proxy_pass http://localhost:3000;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "Upgrade";
  }
}
```

## 常见问题

### Q: 端口被占用怎么办？

A: 使用 `-p` 参数指定其他端口:
```bash
node index.js server -p 8080
```

### Q: 无法连接 WebSocket？

A: 检查:
1. 浏览器控制台是否有错误
2. 防火墙是否阻止连接
3. 端口是否正确

### Q: 进度不更新？

A: 可能原因:
1. WebSocket 断开连接（会自动重连）
2. 后端任务卡住（检查日志）
3. 刷新页面重试

### Q: 如何远程访问？

A: 
1. 确保防火墙开放端口
2. 使用服务器 IP 地址访问
3. 推荐使用反向代理（Nginx/Apache）

### Q: 支持 HTTPS 吗？

A: 需要使用反向代理（Nginx）配置 SSL 证书。

## 安全建议

1. **不要暴露在公网**: 仅在内网使用
2. **使用防火墙**: 限制访问 IP
3. **添加认证**: 在反向代理层添加 Basic Auth
4. **定期备份**: 备份配置和日志文件

## 性能优化

1. **调整并发数**: 根据服务器性能调整 `batchSize`
2. **使用 Redis**: 大规模部署可用 Redis 存储状态
3. **负载均衡**: 多台服务器分担任务
4. **CDN 加速**: 静态资源使用 CDN

## 界面截图

访问界面可看到:
- 🎨 渐变色背景
- 📦 圆角卡片设计
- 📊 实时进度条
- 🎯 流畅动画效果
- 📱 响应式布局

## 开发调试

### 查看日志

服务器日志输出到控制台:
```bash
客户端已连接
WebSocket 已连接
任务已开始...
```

### 修改界面

编辑文件:
- `server/public/index.html` - HTML 结构和样式
- `server/public/app.js` - JavaScript 逻辑

保存后刷新浏览器即可看到变化。

## 扩展功能

可以添加的功能:
- 用户认证
- 多用户支持
- 任务队列管理
- 统计图表
- 视频预览
- 批量下载
- 定时任务

欢迎贡献代码！
