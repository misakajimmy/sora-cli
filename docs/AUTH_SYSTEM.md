## 密码认证和配额系统 - 快速参考

### 已完成修改

1. **配置文件** (config.json)
   - 添加 `passwords` 数组
   - 每个密码配置：password, dailyLimit, description

2. **配额管理器** (src/quotaManager.js)
   - 验证密码
   - 追踪每日使用量
   - 配额检查和消耗

3. **服务端认证** (server/index.js)
   - 添加认证中间件 `authMiddleware`
   - 所有API需要 `X-Password` 请求头
   - 新增 `/api/login` 登录接口
   - 新增 `/api/quota` 配额查询接口

4. **登录页面** (server/public/login.html)
   - 密码输入界面
   - 验证成功后跳转主页

5. **主页修改** (server/public/index.html)
   - Header显示配额：剩余/总量
   - 添加退出登录按钮

6. **前端认证** (server/public/app.js 部分完成)
   - 需要继续修改所有API调用

### 需要手动完成的修改

**app.js 中所有 fetch 调用都需要添加认证头：**

```javascript
// 查找所有这样的调用：
await fetch('/api/XXX', {
  // ...
});

// 改为：
await fetch('/api/XXX', {
  headers: { 'X-Password': currentPassword },
  // ...
});

// 如果有 POST/PUT 请求：
await fetch('/api/XXX', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'X-Password': currentPassword
  },
  body: JSON.stringify(data)
});
```

**需要修改的函数列表（app.js）：**
1. `saveConfig()` - 保存配置
2. `startGeneration()` - 开始生成
3. `loadLogs()` - 加载日志列表
4. `viewLogDetail()` - 查看日志详情
5. `resumeTask()` - 恢复任务

**在页面加载时添加认证检查：**

```javascript
// 在 app.js 最后添加
window.addEventListener('DOMContentLoaded', () => {
  if (!checkAuth()) return;
  
  connectWebSocket();
  loadQuota();  // 加载配额
  loadLogs();
  loadConfig();
  
  // 定期刷新配额
  setInterval(loadQuota, 30000); // 30秒刷新一次
});
```

### 测试步骤

1. 重启服务器：`node index.js server`
2. 浏览器访问 `http://localhost:3000`
3. 应自动跳转到 `/login.html`
4. 输入密码（如：`admin123`）
5. 登录成功后跳转主页
6. 右上角显示配额：`10/10`
7. 生成视频后配额减少
8. 配额用完后无法继续生成

### 配置示例

```json
{
  "passwords": [
    {
      "password": "admin123",
      "dailyLimit": 10,
      "description": "管理员账号"
    },
    {
      "password": "user001",
      "dailyLimit": 3,
      "description": "普通用户1"
    }
  ]
}
```

### 使用记录文件

- 位置：项目根目录 `usage.json`
- 格式：`{ "密码_日期": 使用次数 }`
- 示例：`{ "admin123_2025-11-03": 5 }`
- 自动清理7天前的记录
