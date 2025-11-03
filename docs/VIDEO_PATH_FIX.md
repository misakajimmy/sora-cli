# 视频路径修复说明

## 问题描述

Web 界面预览/下载视频时出现 404 错误：
```
Cannot GET /videos/undefined/downloadsask_20251103_204859%C2%8251103_205235.mp4
```

## 根本原因

前端 JavaScript 代码在解析 `localPath` 时路径处理错误：

**实际路径格式**：`downloads\\task_20251103_204859\\20251103_205235.mp4`

**错误的处理逻辑**：
```javascript
// 错误方式 1：只取文件名
const filename = videoPath.split(/[\\\/]/).pop();
link.href = `/videos/${filename}`;  
// 结果: /videos/20251103_205235.mp4❌ 缺少任务文件夹

// 错误方式 2：索引计算错误
const parts = videoPath.split(/[\\\/]/);
const taskFolder = parts[parts.length - 2];
// ["downloads", "task_xxx", "file.mp4"]
// parts[length-2] = "downloads" ❌ 应该是 "task_xxx"
```

## 修复内容

### 1. 统一路径解析逻辑

```javascript
// 正确的解析方式
const normalized = videoPath.replace(/\\/g, '/');  // 规范化分隔符
const parts = normalized.split('/');
const taskFolder = parts[parts.length - 2];  // 倒数第2个：task_xxx
const filename = parts[parts.length - 1];     // 最后一个：file.mp4

// 生成正确 URL
const url = `/videos/${taskFolder}/${filename}`;
// 结果: /videos/task_20251103_204859/20251103_205235.mp4 ✅
```

### 2. 修改的函数

**文件**: `server/public/app.js`

#### (1) `downloadVideo()` - 第 357-369 行
- **修复前**: 只取文件名
- **修复后**: 正确提取 `taskFolder` 和 `filename`

#### (2) `previewVideo()` - 第 517-549 行  
- **修复前**: 有两个同名函数，路径解析错误
- **修复后**: 删除重复定义，统一使用正确的路径解析

#### (3) 任务列表渲染 - 第 320 行
- **修复前**: 传递了错误的第二个参数
- **修复后**: 移除多余参数

## 测试步骤

1. **停止服务器** (Ctrl+C)

2. **重启服务器**
   ```bash
   node index.js server
   ```

3. **刷新浏览器** (Ctrl+F5 强制刷新)

4. **测试功能**
   - 点击任务卡片查看详情
   - 点击"👁️ 预览视频"按钮
   - 点击"⬇️ 下载视频"按钮

## 预期结果

- 视频 URL 格式正确：`/videos/task_20251103_204859/20251103_205235.mp4`
- 浏览器能正常加载和播放视频
- 下载功能正常工作

## 技术细节

### 后端静态文件配置
```javascript
// server/index.js (第15行)
app.use('/videos', express.static(path.join(__dirname, '../downloads')));
```

### 文件系统结构
```
downloads/
  └── task_20251103_204859/     ← 任务文件夹
      └── 20251103_205235.mp4   ← 视频文件
```

### URL 映射
```
/videos/task_20251103_204859/20251103_205235.mp4
   ↓
downloads/task_20251103_204859/20251103_205235.mp4
```

## 修复完成 ✅
