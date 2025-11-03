# PM2 进程管理指南

本文档介绍如何使用 PM2 管理 Sora CLI Web 服务器。

---

## 📖 什么是 PM2？

PM2 是一个生产级的 Node.js 进程管理器，具有内置的负载均衡器。它可以：
- 🔄 自动重启崩溃的应用
- 📊 监控应用性能和资源使用
- 📝 管理应用日志
- 🚀 简化部署流程
- ⚡ 零停机重启

---

## 🚀 快速开始

### 1. 安装依赖

```bash
npm install
```

这会自动安装 PM2（在 devDependencies 中）。

### 2. 启动服务

```bash
npm run pm2:start
```

或直接使用 PM2 命令：

```bash
pm2 start ecosystem.config.js
```

### 3. 验证运行

```bash
npm run pm2:status
```

输出示例：
```
┌─────┬──────────────────┬─────────┬─────────┬──────────┬────────┐
│ id  │ name             │ mode    │ ↺      │ status   │ cpu    │
├─────┼──────────────────┼─────────┼─────────┼──────────┼────────┤
│ 0   │ sora-cli-server  │ fork    │ 0      │ online   │ 0%     │
└─────┴──────────────────┴─────────┴─────────┴──────────┴────────┘
```

---

## 📋 常用命令

### 基础操作

```bash
# 启动服务
npm run pm2:start

# 停止服务
npm run pm2:stop

# 重启服务
npm run pm2:restart

# 删除服务
npm run pm2:delete

# 查看状态
npm run pm2:status

# 查看日志
npm run pm2:logs

# 实时监控
npm run pm2:monit
```

### 高级命令

```bash
# 查看详细信息
pm2 show sora-cli-server

# 清空日志
pm2 flush

# 重载配置（零停机）
pm2 reload sora-cli-server

# 查看所有应用
pm2 list

# 查看实时日志（只看错误）
pm2 logs --err

# 停止所有应用
pm2 stop all

# 删除所有应用
pm2 delete all
```

---

## ⚙️ 配置文件说明

配置文件位于 `ecosystem.config.js`：

```javascript
module.exports = {
  apps: [
    {
      name: 'sora-cli-server',           // 应用名称
      script: './server/index.js',       // 启动脚本
      instances: 1,                      // 实例数量（1=单实例）
      autorestart: true,                 // 自动重启
      watch: false,                      // 文件监控（开发模式可开启）
      max_memory_restart: '1G',          // 内存超过1G自动重启
      env: {
        NODE_ENV: 'production',          // 生产环境变量
        PORT: 3000                       // 端口号
      },
      error_file: './logs/pm2-error.log',  // 错误日志
      out_file: './logs/pm2-out.log',      // 输出日志
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      merge_logs: true,                  // 合并日志
      min_uptime: '10s',                 // 最小运行时间
      max_restarts: 10,                  // 最大重启次数
      restart_delay: 4000                // 重启延迟（毫秒）
    }
  ]
};
```

### 自定义配置

可以根据需要修改配置：

```javascript
// 开启文件监控（自动重启）
watch: true,
watch_options: {
  usePolling: true
},

// 多实例（负载均衡）
instances: 4,  // 或 'max' 使用所有CPU核心

// 修改端口
env: {
  PORT: 8080
},

// 定时重启（每天凌晨2点）
cron_restart: '0 2 * * *',

// 更详细的日志
error_file: './logs/pm2-error-' + new Date().toISOString().slice(0,10) + '.log',
```

---

## 📊 监控和日志

### 实时监控

```bash
npm run pm2:monit
```

显示：
- CPU 使用率
- 内存使用量
- 进程数
- 重启次数
- 实时日志

### 查看日志

```bash
# 实时日志（所有）
npm run pm2:logs

# 只看最近50行
pm2 logs --lines 50

# 只看错误日志
pm2 logs --err

# 只看输出日志
pm2 logs --out

# 查看特定时间的日志
pm2 logs --timestamp "YYYY-MM-DD HH:mm:ss"
```

### 日志文件位置

- **错误日志**: `./logs/pm2-error.log`
- **输出日志**: `./logs/pm2-out.log`
- **PM2 系统日志**: `~/.pm2/logs/`

---

## 🔧 故障排查

### 问题1: 服务无法启动

**症状**: `pm2 start` 后状态显示 `errored` 或 `stopped`

**解决方法**:
```bash
# 查看错误日志
pm2 logs --err

# 查看详细信息
pm2 show sora-cli-server

# 常见原因：
# 1. 端口被占用（修改 PORT 环境变量）
# 2. config.json 配置错误
# 3. 依赖未安装（npm install）
```

### 问题2: 频繁重启

**症状**: 进程不断重启，重启次数持续增加

**解决方法**:
```bash
# 查看错误日志找到根本原因
pm2 logs --err --lines 100

# 常见原因：
# 1. 代码错误（修复代码）
# 2. 内存泄漏（检查内存使用）
# 3. 端口冲突（修改端口）

# 临时停止自动重启
pm2 stop sora-cli-server
```

### 问题3: 日志文件过大

**解决方法**:
```bash
# 清空日志
pm2 flush

# 或手动删除
rm -f ./logs/pm2-*.log

# 设置日志轮转（需安装 pm2-logrotate）
pm2 install pm2-logrotate
pm2 set pm2-logrotate:max_size 10M
pm2 set pm2-logrotate:retain 7
```

### 问题4: 内存占用过高

**解决方法**:
```bash
# 查看内存使用
pm2 monit

# 降低 max_memory_restart 阈值
# 在 ecosystem.config.js 中修改：
max_memory_restart: '512M',  // 从 1G 改为 512M

# 重载配置
pm2 reload sora-cli-server
```

---

## 🚀 生产环境部署

### 1. 开机自启动

```bash
# 保存当前进程列表
pm2 save

# 生成启动脚本
pm2 startup

# 按照提示执行生成的命令（需要 sudo）
# 例如：
sudo env PATH=$PATH:/usr/bin pm2 startup systemd -u yourusername --hp /home/yourusername
```

### 2. 更新应用

```bash
# 拉取最新代码
git pull

# 重启服务（零停机）
npm run pm2:restart

# 或使用 reload（更优雅）
pm2 reload sora-cli-server
```

### 3. 备份和恢复

```bash
# 保存进程列表
pm2 save

# 恢复进程列表
pm2 resurrect

# 备份文件位置
~/.pm2/dump.pm2
```

---

## 📈 性能优化

### 1. 启用集群模式

适合 CPU 密集型应用：

```javascript
// ecosystem.config.js
instances: 'max',  // 使用所有 CPU 核心
exec_mode: 'cluster'
```

### 2. 优化重启策略

```javascript
min_uptime: '30s',      // 运行至少30秒才算成功启动
max_restarts: 5,        // 1分钟内最多重启5次
restart_delay: 5000     // 重启延迟5秒
```

### 3. 内存限制

```javascript
max_memory_restart: '512M',  // 内存限制
kill_timeout: 5000           // 强制终止超时
```

---

## 🔐 安全建议

1. **不要以 root 运行**
   ```bash
   # 创建专用用户
   sudo useradd -m -s /bin/bash sora
   sudo -u sora pm2 start ecosystem.config.js
   ```

2. **限制日志大小**
   ```bash
   pm2 install pm2-logrotate
   ```

3. **监控异常重启**
   ```bash
   # 设置告警（需要配置邮件或 webhook）
   pm2 set pm2:email your@email.com
   ```

---

## 📚 更多资源

- [PM2 官方文档](https://pm2.keymetrics.io/)
- [PM2 GitHub](https://github.com/Unitech/pm2)
- [PM2 配置参考](https://pm2.keymetrics.io/docs/usage/application-declaration/)

---

## 🎯 最佳实践

1. ✅ **使用配置文件** - 而不是命令行参数
2. ✅ **设置日志轮转** - 防止日志占满磁盘
3. ✅ **监控内存使用** - 及时发现内存泄漏
4. ✅ **定期备份配置** - `pm2 save`
5. ✅ **使用 watch 开发** - 生产环境关闭
6. ✅ **配置自动重启限制** - 防止无限重启
7. ✅ **使用环境变量** - 区分开发/生产环境

---

**文档版本**: v1.0  
**最后更新**: 2024-11-04
