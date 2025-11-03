const express = require('express');
const WebSocket = require('ws');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const SoraClient = require('../src/soraClient');
const TaskManager = require('../src/taskManager');
const QuotaManager = require('../src/quotaManager');

const app = express();
const PORT = process.env.PORT || 3000;

// 初始化配额管理器
const quotaManager = new QuotaManager();

// 定期清理过期数据（每天凌晨）
setInterval(() => {
  quotaManager.cleanupOldData();
}, 24 * 60 * 60 * 1000);

// 中间件
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// 提供视频文件访问
app.use('/videos', express.static(path.join(__dirname, '../downloads')));

// 提供 usage.json 只读访问（用于管理员面板）
app.get('/usage.json', (req, res) => {
  const usageFile = './usage.json';
  if (fs.existsSync(usageFile)) {
    res.sendFile(path.resolve(usageFile));
  } else {
    res.json({});
  }
});

// 文件上传配置
const upload = multer({ dest: 'uploads/' });

// 加载配置
let config = null;
try {
  config = JSON.parse(fs.readFileSync('./config.json', 'utf8'));
} catch (error) {
  console.error('配置文件加载失败:', error.message);
}

// 认证中间件
function authMiddleware(req, res, next) {
  const password = req.headers['x-password'];
  
  if (!password) {
    return res.status(401).json({ success: false, error: '未提供密码' });
  }

  const result = quotaManager.validatePassword(password, config.passwords || []);
  
  if (!result.valid) {
    return res.status(401).json({ success: false, error: '密码错误' });
  }

  // 将配额信息附加到请求对象
  req.quotaInfo = result;
  next();
}

// 加载配置
try {
  config = JSON.parse(fs.readFileSync('./config.json', 'utf8'));
} catch (error) {
  console.error('配置文件加载失败:', error.message);
}

// WebSocket 服务器
const wss = new WebSocket.Server({ noServer: true });
const clients = new Set();

wss.on('connection', (ws) => {
  clients.add(ws);
  console.log('客户端已连接');

  ws.on('close', () => {
    clients.delete(ws);
    console.log('客户端已断开');
  });
});

// 广播消息给所有客户端
function broadcast(data) {
  const message = JSON.stringify(data);
  clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  });
}

// API 路由

// 登录验证
app.post('/api/login', (req, res) => {
  const { password } = req.body;
  
  if (!password) {
    return res.status(400).json({ success: false, error: '请输入密码' });
  }

  const result = quotaManager.validatePassword(password, config.passwords || []);
  
  if (!result.valid) {
    return res.status(401).json({ success: false, error: '密码错误' });
  }

  res.json({
    success: true,
    quota: {
      password: result.password,
      dailyLimit: result.dailyLimit,
      used: result.used,
      remaining: result.remaining,
      description: result.description
    }
  });
});

// 获取配额信息（需要认证）
app.get('/api/quota', authMiddleware, (req, res) => {
  res.json({
    success: true,
    quota: {
      dailyLimit: req.quotaInfo.dailyLimit,
      used: req.quotaInfo.used,
      remaining: req.quotaInfo.remaining,
      description: req.quotaInfo.description
    }
  });
});

// 获取配置（不需要认证，但隐藏敏感信息）
app.get('/api/config', (req, res) => {
  const safeConfig = { ...config };
  delete safeConfig.apiKey;
  delete safeConfig.authorization;
  delete safeConfig.passwords;
  res.json(safeConfig || {});
});

// 更新配置（需要认证）
app.post('/api/config', authMiddleware, (req, res) => {
  try {
    // 保留原有的 passwords 配置
    const newConfig = {
      ...req.body,
      passwords: config.passwords || []  // 保留原密码配置
    };
    
    config = newConfig;
    fs.writeFileSync('./config.json', JSON.stringify(config, null, 2));
    res.json({ success: true, message: '配置已保存' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 开始生成任务（需要认证和配额检查）
app.post('/api/start', authMiddleware, async (req, res) => {
  try {
    // 检查配额
    if (req.quotaInfo.remaining <= 0) {
      return res.status(403).json({ 
        success: false, 
        error: `今日配额已用完 (${req.quotaInfo.used}/${req.quotaInfo.dailyLimit})` 
      });
    }

    // 从请求体获取视频配置
    const videos = req.body.videos || config.videos;
    
    // 计算要生成的视频数量
    const totalVideos = videos.reduce((sum, v) => sum + (v.count || 1), 0);
    
    // 检查配额是否足够
    if (totalVideos > req.quotaInfo.remaining) {
      return res.status(403).json({ 
        success: false, 
        error: `配额不足：需要 ${totalVideos} 个，剩余 ${req.quotaInfo.remaining} 个` 
      });
    }

    // 消耗配额
    quotaManager.consumeQuota(req.quotaInfo.password, totalVideos);
    
    // 构建临时配置（不保存到文件）
    const tempConfig = {
      ...config,
      videos: videos
    };
    
    const client = new SoraClient(tempConfig);
    const taskManager = new TaskManager(tempConfig, client);
    
    // 重写进度回调以支持 WebSocket
    const originalProcessTask = taskManager.processTask.bind(taskManager);
    taskManager.processTask = async function(task) {
      const originalBar = this.progressBars.get(task.index);
      
      // 创建自定义进度条包装器
      const customBar = {
        update: (progress, options) => {
          // 发送进度到 WebSocket
          broadcast({
            type: 'progress',
            taskIndex: task.index,
            progress: progress,
            status: options.status,
            label: options.taskLabel
          });
          
          // 调用原始进度条
          if (originalBar) {
            originalBar.update(progress, options);
          }
        }
      };
      
      this.progressBars.set(task.index, customBar);
      return await originalProcessTask(task);
    };
    
    // 异步执行任务
    taskManager.runTasks().then(() => {
      broadcast({ type: 'complete', message: '所有任务已完成' });
    }).catch((error) => {
      broadcast({ type: 'error', message: error.message });
    });
    
    res.json({ success: true, message: '任务已开始' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 列出日志文件（需要认证）
app.get('/api/logs', authMiddleware, (req, res) => {
  try {
    const logsDir = './logs';
    if (!fs.existsSync(logsDir)) {
      return res.json([]);
    }

    const files = fs.readdirSync(logsDir)
      .filter(f => f.startsWith('task_') && f.endsWith('.json'))
      .map(file => {
        const filePath = path.join(logsDir, file);
        const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        return {
          filename: file,
          createdAt: data.createdAt,
          total: data.tasks.length,
          completed: data.completed || 0,
          failed: data.failed || 0
        };
      })
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    res.json(files);
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 获取日志详情（需要认证）
app.get('/api/logs/:filename', authMiddleware, (req, res) => {
  try {
    const filePath = path.join('./logs', req.params.filename);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, error: '日志文件不存在' });
    }
    const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    res.json(data);
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 恢复任务（需要认证和配额检查）
app.post('/api/resume/:filename', authMiddleware, async (req, res) => {
  try {
    // 检查配额
    if (req.quotaInfo.remaining <= 0) {
      return res.status(403).json({ 
        success: false, 
        error: `今日配额已用完 (${req.quotaInfo.used}/${req.quotaInfo.dailyLimit})` 
      });
    }
    
    const logFile = path.join('./logs', req.params.filename);
    
    // 读取日志文件，统计未完成的任务数
    let pendingTasksCount = 0;
    try {
      const logData = JSON.parse(fs.readFileSync(logFile, 'utf8'));
      pendingTasksCount = logData.tasks.filter(task => 
        task.status !== 'succeeded' && task.status !== 'failed'
      ).length;
    } catch (error) {
      return res.status(400).json({ 
        success: false, 
        error: '无法读取任务日志' 
      });
    }
    
    // 检查配额是否足够
    if (pendingTasksCount > req.quotaInfo.remaining) {
      return res.status(403).json({ 
        success: false, 
        error: `配额不足：需要 ${pendingTasksCount} 个，剩余 ${req.quotaInfo.remaining} 个` 
      });
    }
    
    // 消耗配额
    if (pendingTasksCount > 0) {
      quotaManager.consumeQuota(req.quotaInfo.password, pendingTasksCount);
    }
    
    const client = new SoraClient(config);
    const taskManager = new TaskManager(config, client, logFile);
    
    taskManager.resumeTasks().then(() => {
      broadcast({ type: 'complete', message: '任务已恢复完成' });
    }).catch((error) => {
      broadcast({ type: 'error', message: error.message });
    });
    
    res.json({ success: true, message: '任务恢复中' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 上传图片
app.post('/api/upload', upload.single('image'), (req, res) => {
  try {
    const file = req.file;
    if (!file) {
      return res.status(400).json({ success: false, error: '未上传文件' });
    }
    res.json({ 
      success: true, 
      path: file.path,
      filename: file.originalname 
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 启动服务器
const server = app.listen(PORT, () => {
  console.log(`\n🚀 Sora CLI Web Server 已启动`);
  console.log(`📡 访问地址: http://localhost:${PORT}`);
  console.log(`🔌 WebSocket: ws://localhost:${PORT}\n`);
});

// WebSocket 升级
server.on('upgrade', (request, socket, head) => {
  wss.handleUpgrade(request, socket, head, (ws) => {
    wss.emit('connection', ws, request);
  });
});

module.exports = app;
