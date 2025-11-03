// 认证和配额管理
let currentPassword = null;
let quotaInfo = null;

// 检查登录状态
function checkAuth() {
  const password = localStorage.getItem('sora_password');
  if (!password) {
    window.location.href = '/login.html';
    return false;
  }
  currentPassword = password;
  return true;
}

// 获取认证headers
function getAuthHeaders() {
  return {
    'Content-Type': 'application/json',
    'X-Password': currentPassword
  };
}

// 加载配额信息
async function loadQuota() {
  try {
    const response = await fetch('/api/quota', {
      headers: { 'X-Password': currentPassword }
    });
    
    const result = await response.json();
    
    if (result.success) {
      quotaInfo = result.quota;
      updateQuotaDisplay();
    } else {
      // 认证失败，跳转登录页
      localStorage.removeItem('sora_password');
      window.location.href = '/login.html';
    }
  } catch (error) {
    console.error('加载配额失败:', error);
  }
}

// 更新配额显示
function updateQuotaDisplay() {
  if (!quotaInfo) return;
  
  document.getElementById('quotaRemaining').textContent = quotaInfo.remaining;
  document.getElementById('quotaTotal').textContent = quotaInfo.dailyLimit;
  
  // 根据剩余量改变颜色
  const remaining = quotaInfo.remaining;
  const total = quotaInfo.dailyLimit;
  const percentage = (remaining / total) * 100;
  
  const quotaElement = document.getElementById('quotaRemaining');
  if (percentage <= 0) {
    quotaElement.style.color = '#e74c3c';
  } else if (percentage <= 30) {
    quotaElement.style.color = '#f39c12';
  } else {
    quotaElement.style.color = '#667eea';
  }
}

// 退出登录
function logout() {
  localStorage.removeItem('sora_password');
  localStorage.removeItem('sora_quota');
  window.location.href = '/login.html';
}

// WebSocket 连接
let ws = null;
const progressMap = new Map();

function connectWebSocket() {
  ws = new WebSocket(`ws://${window.location.host}`);
  
  ws.onopen = () => {
    console.log('WebSocket 已连接');
  };
  
  ws.onmessage = (event) => {
    const data = JSON.parse(event.data);
    handleWebSocketMessage(data);
  };
  
  ws.onclose = () => {
    console.log('WebSocket 已断开，5秒后重连...');
    setTimeout(connectWebSocket, 5000);
  };
}

function handleWebSocketMessage(data) {
  switch (data.type) {
    case 'progress':
      updateProgress(data);
      break;
    case 'complete':
      showAlert(data.message, 'success');
      loadLogs();
      break;
    case 'error':
      showAlert(data.message, 'error');
      break;
  }
}

function updateProgress(data) {
  const container = document.getElementById('progressContainer');
  let item = progressMap.get(data.taskIndex);
  
  if (!item) {
    item = createProgressItem(data);
    progressMap.set(data.taskIndex, item);
    container.appendChild(item);
    
    const placeholder = container.querySelector('p');
    if (placeholder) {
      placeholder.remove();
    }
  }
  
  const bar = item.querySelector('.progress-bar');
  const percentage = item.querySelector('.progress-percentage');
  const status = item.querySelector('.status-badge');
  
  bar.style.width = `${data.progress}%`;
  percentage.textContent = `${data.progress}%`;
  status.textContent = data.status;
  status.className = `status-badge status-${getStatusClass(data.status)}`;
}

function createProgressItem(data) {
  const div = document.createElement('div');
  div.className = 'progress-item';
  div.innerHTML = `
    <div class="progress-header">
      <span class="progress-label">${data.label}</span>
      <div>
        <span class="progress-percentage">0%</span>
        <span class="status-badge status-pending">pending</span>
      </div>
    </div>
    <div class="progress-bar-bg">
      <div class="progress-bar" style="width: 0%"></div>
    </div>
  `;
  return div;
}

function getStatusClass(status) {
  const map = {
    'succeeded': 'success',
    'failed': 'error',
    'running': 'running',
    'pending': 'pending'
  };
  return map[status] || 'pending';
}

// 模态框控制
function openSettings() {
  document.getElementById('settingsModal').classList.add('show');
}

function closeSettings() {
  document.getElementById('settingsModal').classList.remove('show');
}

function closeTaskDetail() {
  // 停止所有视频播放
  const videos = document.querySelectorAll('#taskDetailModal video');
  videos.forEach(video => {
    video.pause();
    video.currentTime = 0;
    video.src = ''; // 释放资源
  });
  
  document.getElementById('taskDetailModal').classList.remove('show');
}

// 点击模态框外部关闭
window.onclick = function(event) {
  const settingsModal = document.getElementById('settingsModal');
  const taskModal = document.getElementById('taskDetailModal');
  
  if (event.target === settingsModal) {
    closeSettings();
  }
  if (event.target === taskModal) {
    closeTaskDetail();
  }
}

// API 调用
async function loadConfig() {
  try {
    // 确保已登录
    if (!currentPassword) {
      console.log('未登录，跳过加载配置');
      return;
    }
    
    const response = await fetch('/api/config');
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    
    const config = await response.json();
    
    document.getElementById('apiKey').value = config.apiKey || '';
    document.getElementById('authorization').value = config.authorization || '';
    document.getElementById('batchSize').value = config.batchSize || 3;
    document.getElementById('pollInterval').value = config.pollInterval || 5000;
    document.getElementById('continuousMode').checked = config.continuousMode || false;
    
    console.log('配置已加载');
  } catch (error) {
    console.error('加载配置失败:', error);
  }
}

async function saveConfig() {
  try {
    const config = {
      apiKey: document.getElementById('apiKey').value,
      apiHost: 'https://grsai.dakka.com.cn',
      uploadHost: 'https://api.grsai.com',
      authorization: document.getElementById('authorization').value,
      downloadDir: './downloads',
      continuousMode: document.getElementById('continuousMode').checked,
      batchSize: parseInt(document.getElementById('batchSize').value),
      retryLimit: 3,
      pollInterval: parseInt(document.getElementById('pollInterval').value),
      videos: []
    };
    
    const response = await fetch('/api/config', {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(config)
    });
    
    const result = await response.json();
    showAlert(result.message, result.success ? 'success' : 'error');
  } catch (error) {
    showAlert('保存配置失败: ' + error.message, 'error');
  }
}

async function startGeneration() {
  try {
    const prompt = document.getElementById('prompt').value;
    if (!prompt.trim()) {
      showAlert('请输入提示词', 'error');
      return;
    }

    // 检查配额
    if (quotaInfo && quotaInfo.remaining <= 0) {
      showAlert(`配额不足：剩余 0/${quotaInfo.dailyLimit}`, 'error');
      return;
    }

    const count = parseInt(document.getElementById('count').value);
    
    // 检查配额是否足够
    if (quotaInfo && count > quotaInfo.remaining) {
      showAlert(`配额不足：需要 ${count} 个，剩余 ${quotaInfo.remaining} 个`, 'error');
      return;
    }

    const videoConfig = {
      prompt: prompt,
      aspectRatio: document.getElementById('aspectRatio').value,
      duration: parseInt(document.getElementById('duration').value),
      size: document.getElementById('size').value,
      count: count,
      url: '',
      localImagePath: ''
    };

    const imageFile = document.getElementById('imageUpload').files[0];
    if (imageFile) {
      const formData = new FormData();
      formData.append('image', imageFile);
      
      const uploadResponse = await fetch('/api/upload', {
        method: 'POST',
        body: formData
      });
      
      const uploadResult = await uploadResponse.json();
      if (uploadResult.success) {
        videoConfig.localImagePath = uploadResult.path;
      }
    }

    // 直接发送视频配置给 /api/start，不保存到配置文件
    const response = await fetch('/api/start', { 
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({
        videos: [videoConfig]
      })
    });
    const result = await response.json();
    
    showAlert(result.message, result.success ? 'success' : 'error');
    
    if (result.success) {
      const container = document.getElementById('progressContainer');
      container.innerHTML = '';
      progressMap.clear();
      
      // 刷新配额显示
      await loadQuota();
    }
  } catch (error) {
    showAlert('开始生成失败: ' + error.message, 'error');
  }
}

async function loadLogs() {
  try {
    // 确保已登录
    if (!currentPassword) {
      console.log('未登录，跳过加载日志');
      return;
    }
    
    const response = await fetch('/api/logs', {
      headers: { 'X-Password': currentPassword }
    });
    
    // 检查响应状态
    if (!response.ok) {
      if (response.status === 401) {
        // 认证失败，跳转登录页
        console.error('认证失败，跳转登录页');
        localStorage.removeItem('sora_password');
        window.location.href = '/login.html';
        return;
      }
      throw new Error(`HTTP ${response.status}`);
    }
    
    const logs = await response.json();
    
    const container = document.getElementById('logList');
    
    // 确保logs是数组
    if (!Array.isArray(logs)) {
      console.error('logs不是数组:', logs);
      container.innerHTML = '<p style="color: #999; text-align: center; padding: 20px 0;">暂无任务日志</p>';
      return;
    }
    
    if (logs.length === 0) {
      container.innerHTML = '<p style="color: #999; text-align: center; padding: 20px 0;">暂无任务日志</p>';
      return;
    }
    
    container.innerHTML = logs.map(log => `
      <div class="log-item" onclick="viewLogDetail('${log.filename}')">
        <div class="log-header">
          <span class="log-filename">${log.filename}</span>
          <span class="status-badge ${getLogStatusClass(log)}">
            ${log.completed}/${log.total}
          </span>
        </div>
        <div class="log-stats">
          📅 ${new Date(log.createdAt).toLocaleString('zh-CN')}
          ${log.failed > 0 ? `· ❌ ${log.failed} 失败` : ''}
        </div>
      </div>
    `).join('');
  } catch (error) {
    console.error('加载日志失败:', error);
    // 不显示错误给用户，静默失败
  }
}

function getLogStatusClass(log) {
  const pending = log.total - log.completed - log.failed;
  if (pending > 0) return 'status-running';
  if (log.failed > 0) return 'status-error';
  return 'status-success';
}

async function viewLogDetail(filename) {
  try {
    const response = await fetch(`/api/logs/${filename}`, {
      headers: { 'X-Password': currentPassword }
    });
    const log = await response.json();
    
    // 生成任务详情HTML
    const detailHTML = `
      <div class="task-detail">
        <div style="margin-bottom: 20px; padding: 15px; background: #f9f9f9; border-radius: 12px;">
          <p style="color: #666; margin-bottom: 8px;">
            📅 创建时间: ${new Date(log.createdAt).toLocaleString('zh-CN')}
          </p>
          ${log.updatedAt ? `
            <p style="color: #666; margin-bottom: 8px;">
              🔄 更新时间: ${new Date(log.updatedAt).toLocaleString('zh-CN')}
            </p>
          ` : ''}
          <p style="color: #666;">
            📊 任务统计: 总数 ${log.tasks.length} · 完成 ${log.completed} · 失败 ${log.failed}
          </p>
        </div>

        <div style="display: flex; gap: 10px; margin-bottom: 20px;">
          <button class="btn btn-primary" onclick="resumeTask('${filename}')">
            🔄 恢复任务
          </button>
          <button class="btn btn-secondary" onclick="closeTaskDetail()">
            关闭
          </button>
        </div>

        <div class="card-title" style="margin-bottom: 15px;">视频列表</div>
        <div class="task-grid">
          ${log.tasks.map((task, idx) => `
            <div class="task-card" style="cursor: pointer;" onclick="showTaskInfo(${JSON.stringify(task).replace(/"/g, '&quot;')})">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                <span style="font-weight: 600; color: #333;">#${idx + 1}</span>
                <span class="status-badge status-${getStatusClass(task.status)}">
                  ${task.status}
                </span>
              </div>
              <div class="task-info" style="margin-bottom: 8px;">
                ${task.prompt.substring(0, 50)}${task.prompt.length > 50 ? '...' : ''}
              </div>
              <div style="font-size: 11px; color: #999; margin-bottom: 8px;">
                📐 ${task.config.aspectRatio || '16:9'} · 
                ⏱️ ${task.config.duration || 10}s · 
                🎨 ${task.config.size === 'large' ? '高清' : '标清'}
              </div>
              ${task.localPath ? `
                <div class="task-actions">
                  <button class="btn btn-primary btn-small" onclick="event.stopPropagation(); previewVideo(decodeURIComponent('${encodeURIComponent(task.localPath)}'))">
                    👁️ 预览
                  </button>
                  <button class="btn btn-success btn-small" onclick="event.stopPropagation(); downloadVideo(decodeURIComponent('${encodeURIComponent(task.localPath)}'))">
                    ⬇️ 下载
                  </button>
                </div>
              ` : ''}
            </div>
          `).join('')}
        </div>
      </div>
    `;
    
    document.getElementById('taskDetailContent').innerHTML = detailHTML;
    document.getElementById('taskDetailModal').classList.add('show');
  } catch (error) {
    showAlert('加载任务详情失败: ' + error.message, 'error');
  }
}

async function resumeTask(filename) {
  try {
    // 检查配额
    if (quotaInfo && quotaInfo.remaining <= 0) {
      showAlert(`配额不足：剩余 0/${quotaInfo.dailyLimit}`, 'error');
      return;
    }
    
    const response = await fetch(`/api/resume/${filename}`, {
      method: 'POST',
      headers: { 'X-Password': currentPassword }
    });
    const result = await response.json();
    
    showAlert(result.message, result.success ? 'success' : 'error');
    
    if (result.success) {
      // 刷新配额
      await loadQuota();
    }
    
    closeTaskDetail();
  } catch (error) {
    showAlert('恢复任务失败: ' + error.message, 'error');
  }
}

// previewVideo 函数已移到下方统一定义

function downloadVideo(videoPath) {
  // 修复：正确解析包含任务文件夹的路径
  const normalized = videoPath.replace(/\\/g, '/');
  const parts = normalized.split('/');
  const taskFolder = parts[parts.length - 2]; // task_xxx
  const filename = parts[parts.length - 1];
  
  const link = document.createElement('a');
  link.href = `/videos/${taskFolder}/${filename}`;
  link.download = filename;
  link.click();
  showAlert('开始下载: ' + filename, 'success');
}

function showAlert(message, type) {
  const alert = document.getElementById('alert');
  alert.textContent = message;
  alert.className = `alert alert-${type} show`;
  
  setTimeout(() => {
    alert.classList.remove('show');
  }, 5000);
}

// 初始化
connectWebSocket();
loadLogs();
loadConfig();

// 定期刷新日志
setInterval(loadLogs, 10000);

function showTaskInfo(task) {
  const detailHTML = `
    <div class="task-detail">
      <div class="card-title" style="margin-bottom: 15px;">📝 任务详细信息</div>
      
      <div style="background: #f9f9f9; padding: 20px; border-radius: 12px; margin-bottom: 20px;">
        <div style="margin-bottom: 15px;">
          <div style="font-weight: 600; color: #333; margin-bottom: 8px;">提示词</div>
          <div style="color: #666; line-height: 1.6; padding: 12px; background: white; border-radius: 8px;">
            ${task.prompt}
          </div>
        </div>

        <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 15px; margin-bottom: 15px;">
          <div>
            <div style="font-weight: 600; color: #333; margin-bottom: 5px;">宽高比</div>
            <div style="color: #666;">📐 ${task.config.aspectRatio || '16:9'}</div>
          </div>
          <div>
            <div style="font-weight: 600; color: #333; margin-bottom: 5px;">时长</div>
            <div style="color: #666;">⏱️ ${task.config.duration || 10} 秒</div>
          </div>
          <div>
            <div style="font-weight: 600; color: #333; margin-bottom: 5px;">画质</div>
            <div style="color: #666;">🎨 ${task.config.size === 'large' ? '高清' : '标清'}</div>
          </div>
          <div>
            <div style="font-weight: 600; color: #333; margin-bottom: 5px;">状态</div>
            <div><span class="status-badge status-${getStatusClass(task.status)}">${task.status}</span></div>
          </div>
        </div>

        ${task.totalCopies > 1 ? `
          <div style="margin-bottom: 15px;">
            <div style="font-weight: 600; color: #333; margin-bottom: 5px;">批量信息</div>
            <div style="color: #666;">🔢 第 ${task.copyIndex} 个，共 ${task.totalCopies} 个</div>
          </div>
        ` : ''}

        ${task.config.url || task.config.localImagePath ? `
          <div style="margin-bottom: 15px;">
            <div style="font-weight: 600; color: #333; margin-bottom: 5px;">参考图片</div>
            <div style="color: #666;">🖼️ ${task.config.url ? '在线URL' : '本地上传'}</div>
          </div>
        ` : ''}

        ${task.progress ? `
          <div style="margin-bottom: 15px;">
            <div style="font-weight: 600; color: #333; margin-bottom: 5px;">进度</div>
            <div class="progress-bar-bg">
              <div class="progress-bar" style="width: ${task.progress}%"></div>
            </div>
            <div style="color: #667eea; font-size: 12px; margin-top: 5px;">${task.progress}%</div>
          </div>
        ` : ''}

        ${task.id ? `
          <div style="margin-bottom: 15px;">
            <div style="font-weight: 600; color: #333; margin-bottom: 5px;">任务ID</div>
            <div style="color: #999; font-size: 12px; font-family: monospace;">${task.id}</div>
          </div>
        ` : ''}

        ${task.error ? `
          <div style="margin-bottom: 15px;">
            <div style="font-weight: 600; color: #e74c3c; margin-bottom: 5px;">错误信息</div>
            <div style="color: #e74c3c; padding: 10px; background: #fee; border-radius: 8px; font-size: 13px;">
              ${task.error}
            </div>
          </div>
        ` : ''}

        ${task.videoUrl ? `
          <div style="margin-bottom: 15px;">
            <div style="font-weight: 600; color: #333; margin-bottom: 5px;">视频URL</div>
            <div style="color: #999; font-size: 11px; word-break: break-all; padding: 10px; background: white; border-radius: 8px;">
              ${task.videoUrl}
            </div>
          </div>
        ` : ''}

        ${task.localPath ? `
          <div style="margin-bottom: 15px;">
            <div style="font-weight: 600; color: #333; margin-bottom: 5px;">本地路径</div>
            <div style="color: #999; font-size: 12px; font-family: monospace; padding: 10px; background: white; border-radius: 8px;">
              ${task.localPath}
            </div>
          </div>
        ` : ''}

        <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px;">
          <div>
            <div style="font-weight: 600; color: #333; margin-bottom: 5px;">创建时间</div>
            <div style="color: #666; font-size: 12px;">${new Date(task.createdAt).toLocaleString('zh-CN')}</div>
          </div>
          ${task.completedAt ? `
            <div>
              <div style="font-weight: 600; color: #333; margin-bottom: 5px;">完成时间</div>
              <div style="color: #666; font-size: 12px;">${new Date(task.completedAt).toLocaleString('zh-CN')}</div>
            </div>
          ` : ''}
        </div>
      </div>

      ${task.localPath ? `
        <div style="display: flex; gap: 10px; margin-bottom: 20px;">
          <button class="btn btn-primary" onclick="previewVideoFromInfo(decodeURIComponent('${encodeURIComponent(task.localPath)}'))" style="flex: 1;">
            👁️ 预览视频
          </button>
          <button class="btn btn-success" onclick="downloadVideo(decodeURIComponent('${encodeURIComponent(task.localPath)}'))" style="flex: 1;">
            ⬇️ 下载视频
          </button>
        </div>
      ` : ''}

      <button class="btn btn-secondary" onclick="history.back()" style="width: 100%;">
        ← 返回列表
      </button>
    </div>
  `;
  
  document.getElementById('taskDetailContent').innerHTML = detailHTML;
}

function previewVideoFromInfo(videoPath) {
  previewVideo(videoPath, '');
}

// 保存浏览历史
let viewHistory = [];

function previewVideo(videoPath, filename = null) {
  viewHistory.push(document.getElementById('taskDetailContent').innerHTML);
  
  // 修复：正确解析包含任务文件夹的路径
  const normalized = videoPath.replace(/\\/g, '/');
  const parts = normalized.split('/');
  const taskFolder = parts[parts.length - 2]; // task_xxx
  const videoFilename = parts[parts.length - 1];
  
  // 对路径进行编码以避免转义问题
  const encodedPath = encodeURIComponent(videoPath);
  
  const previewHTML = `
    <div class="video-preview">
      <video controls autoplay style="width: 100%; border-radius: 12px;">
        <source src="/videos/${taskFolder}/${videoFilename}" type="video/mp4">
        您的浏览器不支持视频播放
      </video>
    </div>
    <div style="margin-top: 15px;">
      <div style="background: #f9f9f9; padding: 15px; border-radius: 12px; margin-bottom: 15px;">
        <div style="font-weight: 600; color: #333; margin-bottom: 8px;">文件信息</div>
        <div style="color: #666; font-size: 13px;">
          📁 文件夹: ${taskFolder}<br>
          📄 文件名: ${videoFilename}
        </div>
      </div>
      <div style="display: flex; gap: 10px;">
        <button class="btn btn-success" onclick="downloadVideo(decodeURIComponent('${encodedPath}'))" style="flex: 1;">
          ⬇️ 下载视频
        </button>
        <button class="btn btn-secondary" onclick="history.back()" style="flex: 1;">
          ← 返回
        </button>
      </div>
    </div>
  `;
  
  document.getElementById('taskDetailContent').innerHTML = previewHTML;
}

// 浏览历史回退
history.back = function() {
  if (viewHistory.length > 0) {
    document.getElementById('taskDetailContent').innerHTML = viewHistory.pop();
  }
}

// 页面加载初始化
window.addEventListener('DOMContentLoaded', async () => {
  // 检查认证
  if (!checkAuth()) {
    return;
  }
  
  console.log('认证通过，密码已设置');
  
  // 初始化 WebSocket
  connectWebSocket();
  
  try {
    // 按顺序加载数据
    await loadQuota();     // 先加载配额
    await loadConfig();    // 加载配置
    await loadLogs();      // 加载日志
    
    console.log('初始化完成');
  } catch (error) {
    console.error('初始化失败:', error);
  }
  
  // 定期刷新配额（30秒一次）
  setInterval(async () => {
    try {
      await loadQuota();
    } catch (error) {
      console.error('刷新配额失败:', error);
    }
  }, 30000);
  
  // 定期刷新日志（10秒一次）
  setInterval(async () => {
    try {
      await loadLogs();
    } catch (error) {
      console.error('刷新日志失败:', error);
    }
  }, 10000);
});
