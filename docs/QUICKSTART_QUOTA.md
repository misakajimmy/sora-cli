# 🚀 多用户余量管理 - 快速开始指南

本指南帮助你快速配置和使用多用户余量管理系统。

---

## 📦 前置条件

- Node.js 已安装
- 项目依赖已安装 (`yarn install`)
- 已配置 API Key

---

## ⚙️ 第一步：配置密码和配额

编辑 `config.json` 文件，添加用户密码：

```json
{
  "apiKey": "你的API密钥",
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
    },
    {
      "password": "user002",
      "dailyLimit": 3,
      "description": "普通用户2"
    },
    {
      "password": "test",
      "dailyLimit": 1,
      "description": "测试账号"
    }
  ]
}
```

**配置说明：**
- `password`: 登录密码（建议使用强密码）
- `dailyLimit`: 每日生成视频数量限制
- `description`: 账号描述（可选，便于识别）

---

## 🎬 第二步：启动服务器

### Windows

```bash
# 双击运行
start-server.bat

# 或命令行运行
node server/index.js
```

### Linux/Mac

```bash
node server/index.js
```

服务器将在 `http://localhost:3000` 启动。

---

## 🌐 第三步：使用 Web 界面

### 1. 打开浏览器

访问：`http://localhost:3000`

会自动跳转到登录页面。

### 2. 登录

- 输入配置的密码（如 `admin123`）
- 点击"登录"按钮

### 3. 查看配额

登录后，右上角显示你的配额：

```
今日配额
 7/10
```

- 左侧数字：剩余可用次数
- 右侧数字：每日总限额

### 4. 生成视频

1. 填写提示词
2. 选择参数（宽高比、时长、画质等）
3. 点击"开始生成"
4. 配额会自动扣除

---

## 👥 多用户使用场景

### 场景 1：团队协作

**角色分配：**
- 管理员（10次/天）：负责重要项目
- 设计师（5次/天）：日常创作
- 测试人员（2次/天）：功能测试

**配置示例：**
```json
{
  "passwords": [
    { "password": "manager", "dailyLimit": 10, "description": "项目经理" },
    { "password": "designer1", "dailyLimit": 5, "description": "设计师A" },
    { "password": "designer2", "dailyLimit": 5, "description": "设计师B" },
    { "password": "tester", "dailyLimit": 2, "description": "测试员" }
  ]
}
```

### 场景 2：客户服务

**角色分配：**
- VIP客户（20次/天）：高频使用
- 普通客户（5次/天）：正常使用
- 试用客户（1次/天）：体验功能

**配置示例：**
```json
{
  "passwords": [
    { "password": "vip_client001", "dailyLimit": 20, "description": "VIP客户" },
    { "password": "client_regular", "dailyLimit": 5, "description": "普通客户" },
    { "password": "trial_user", "dailyLimit": 1, "description": "试用账号" }
  ]
}
```

---

## 📊 监控和管理

### 访问管理员面板

打开浏览器访问：
```
http://localhost:3000/admin.html
```

**面板功能：**
- 查看所有用户配额使用情况
- 实时使用率统计
- 配额剩余可视化

**刷新频率：**
- 自动刷新：每 30 秒
- 手动刷新：刷新页面

---

## 🔍 配额管理技巧

### 1. 查看配额使用历史

配额数据保存在 `usage.json` 文件中：

```json
{
  "admin123_2024-11-04": 3,
  "user001_2024-11-04": 2,
  "test_2024-11-04": 1
}
```

**格式说明：**
- 键：`密码_日期`
- 值：当日使用次数

### 2. 手动重置配额

**方法 1：删除记录**
```bash
# 删除 usage.json 文件
rm usage.json
```

**方法 2：编辑记录**
```json
{
  "admin123_2024-11-04": 0  // 改为 0
}
```

**方法 3：等待自动重置**
- 每天凌晨自动重置
- 基于日期键自动切换

### 3. 调整用户配额

编辑 `config.json`，修改 `dailyLimit` 值：

```json
{
  "password": "user001",
  "dailyLimit": 5,  // 从 3 改为 5
  "description": "普通用户1"
}
```

**注意：** 修改后需要重启服务器。

---

## 🧪 测试功能

运行测试脚本验证所有功能：

```bash
node test-quota.js
```

**测试内容：**
- ✅ 登录功能
- ✅ 配额查询
- ✅ 多用户独立配额
- ✅ 配额不足拒绝
- ✅ 数据文件访问
- ✅ 管理员面板

---

## ⚠️ 常见问题

### Q1: 登录失败怎么办？

**检查清单：**
1. 确认密码正确
2. 检查 `config.json` 格式
3. 重启服务器
4. 清除浏览器缓存

### Q2: 配额显示不正确？

**解决方法：**
1. 刷新页面（F5）
2. 清除 localStorage
3. 删除 `usage.json` 重新开始

### Q3: 配额用完后无法生成？

**这是正常行为！**
- 等待第二天自动重置
- 或联系管理员调整限额

### Q4: 如何找回密码？

**密码保存在 `config.json` 中**
- 直接查看文件获取密码
- 或修改密码后重启服务器

---

## 🔐 安全建议

### 1. 密码管理

- ✅ 使用强密码
- ✅ 定期更换密码
- ✅ 不要共享密码
- ❌ 避免使用简单密码（如：123456）

### 2. 配额分配

- 管理员：10-20 次/天
- 高级用户：5-10 次/天
- 普通用户：3-5 次/天
- 测试账号：1-2 次/天

### 3. 访问控制

- 限制管理员面板访问
- 使用防火墙限制 IP
- 考虑添加 HTTPS

---

## 📚 进阶功能

### 1. 定期备份

定期备份 `usage.json`：

```bash
# Linux/Mac
cp usage.json usage.json.backup

# Windows
copy usage.json usage.json.backup
```

### 2. 日志分析

查看服务器日志：

```bash
# 实时查看
tail -f server.log

# 搜索特定用户
grep "admin123" server.log
```

### 3. 配额报警

添加监控脚本，当配额接近上限时发送提醒（需自行实现）。

---

## 🎯 最佳实践

1. **初始配置**
   - 先用小配额测试
   - 逐步调整到合适值

2. **日常管理**
   - 定期查看管理员面板
   - 关注使用趋势
   - 及时调整配额

3. **用户支持**
   - 告知用户每日限额
   - 提供使用指南
   - 快速响应问题

---

## 📞 获取帮助

- 查看详细文档：`QUOTA_SYSTEM.md`
- 运行测试：`node test-quota.js`
- 查看服务器日志
- 检查配置文件格式

---

**快速开始指南 v1.0**  
最后更新：2024-11-04