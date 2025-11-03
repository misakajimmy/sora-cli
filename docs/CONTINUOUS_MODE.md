# 连续模式使用指南

## 什么是连续模式？

连续模式用于生成连贯的视频序列，每个视频自动使用前一个视频的最后一帧作为参考图，实现流畅的视频衔接。

## 特点

- ✅ **串行生成**: 按顺序逐个生成，确保连贯性
- ✅ **自动截帧**: 自动截取前一个视频的最后一帧
- ✅ **自动上传**: 自动上传截帧并获取 URL
- ✅ **智能提示词**: 自动添加"接着图片继续生成"

## 配置方法

### 基础配置

```json
{
  "apiKey": "your-api-key",
  "authorization": "your-jwt-token",
  "continuousMode": true,
  "videos": [
    {
      "prompt": "场景1描述"
    },
    {
      "prompt": "场景2描述"
    },
    {
      "prompt": "场景3描述"
    }
  ]
}
```

**注意**: 
- 必须设置 `continuousMode: true`
- 必须配置 `authorization` (用于上传截帧)
- `batchSize` 在连续模式下无效
- 连续模式下不需要设置 `count`，每个 prompt 只生成一次

## 执行流程

```
视频1生成 → 下载 → 截取最后一帧 → 上传
                                ↓
视频2生成 ← 使用视频1的最后一帧
         ↓
        下载 → 截取最后一帧 → 上传
                                ↓
视频3生成 ← 使用视频2的最后一帧
         ↓
        ...
```

## 使用示例

### 示例 1: 制作连续剧情

```json
{
  "continuousMode": true,
  "videos": [
    {
      "prompt": "一只橘猫醒来伸懒腰",
      "aspectRatio": "16:9",
      "duration": 10,
      "size": "small"
    },
    {
      "prompt": "橘猫走向厨房",
      "aspectRatio": "16:9",
      "duration": 10,
      "size": "small"
    },
    {
      "prompt": "橘猫打开冰箱找食物",
      "aspectRatio": "16:9",
      "duration": 10,
      "size": "small"
    },
    {
      "prompt": "橘猫开心地吃猫粮",
      "aspectRatio": "16:9",
      "duration": 10,
      "size": "small"
    }
  ]
}
```

### 示例 2: 产品展示

```json
{
  "continuousMode": true,
  "videos": [
    {
      "prompt": "产品包装盒出现在桌面",
      "aspectRatio": "9:16",
      "duration": 10
    },
    {
      "prompt": "慢慢打开包装盒",
      "aspectRatio": "9:16",
      "duration": 10
    },
    {
      "prompt": "产品从盒中拿出展示",
      "aspectRatio": "9:16",
      "duration": 10
    },
    {
      "prompt": "特写产品细节",
      "aspectRatio": "9:16",
      "duration": 10
    }
  ]
}
```

## 运行命令

```bash
# 使用连续模式配置文件
node index.js start -c config.continuous.json

# 查看日志
node index.js list

# 如果中断，恢复任务
node index.js resume -l logs/task_20241103_143052.json -c config.continuous.json
```

## 文件结构

连续模式会创建额外的帧文件夹：

```
downloads/
├── 20241103_143052.mp4          # 视频1
├── 20241103_143122.mp4          # 视频2
├── 20241103_143152.mp4          # 视频3
└── frames/                      # 截取的帧
    ├── frame_1.jpg              # 视频2的参考图
    ├── frame_2.jpg              # 视频3的参考图
    └── frame_3.jpg              # 视频4的参考图
```

## Prompt 自动处理

### 第一个视频
- **原始 Prompt**: "一只橘猫醒来伸懒腰"
- **实际 Prompt**: "一只橘猫醒来伸懒腰"
- **说明**: 第一个视频没有参考图

### 第二个视频
- **原始 Prompt**: "橘猫走向厨房"
- **实际 Prompt**: "接着图片继续生成。橘猫走向厨房"
- **说明**: 使用视频1的最后一帧

### 第三个视频
- **原始 Prompt**: "橘猫打开冰箱"
- **实际 Prompt**: "接着图片继续生成。橘猫打开冰箱"
- **说明**: 使用视频2的最后一帧

## 注意事项

1. **必须安装 FFmpeg**
   ```bash
   # Windows: 使用 Chocolatey
   choco install ffmpeg
   
   # 或下载: https://ffmpeg.org/download.html
   ```

2. **串行生成较慢**
   - 每个视频必须等前一个完成
   - 不支持并行加速
   - 适合需要连贯性的场景

3. **存储空间**
   - 截取的帧保存在 `downloads/frames/`
   - 可以定期清理不需要的帧

4. **断点续传**
   - 支持中断后继续
   - 会自动使用已生成视频的最后一帧

5. **Token 要求**
   - 必须配置 `authorization`
   - 用于上传截取的帧图片

## 常见问题

### Q: FFmpeg 未安装怎么办？
A: 必须安装 FFmpeg 才能使用连续模式。Windows 用户可使用:
```bash
choco install ffmpeg
```

### Q: 可以并行生成吗？
A: 不可以。连续模式必须串行，以确保每个视频都能使用前一个的最后一帧。

### Q: 第一个视频可以有参考图吗？
A: 可以。在第一个视频配置中添加 `localImagePath` 或 `url` 即可。

### Q: 如何调整截帧质量？
A: 截帧默认为 1920x1080。如需修改，请编辑 `src/soraClient.js` 中的 `extractLastFrame` 方法。

## 高级技巧

### 混合使用参考图

第一个视频可以指定参考图：

```json
{
  "continuousMode": true,
  "videos": [
    {
      "prompt": "基于这个角色开始故事",
      "localImagePath": "D:/character.jpg"
    },
    {
      "prompt": "角色开始行动"
    },
    {
      "prompt": "角色完成任务"
    }
  ]
}
```

### 分段生成

可以分多次执行，利用断点续传：

```bash
# 第一次：生成前3个
node index.js start -c config.continuous.json

# 中断...

# 第二次：继续剩余的
node index.js resume -l logs/task_xxx.json -c config.continuous.json
```

## 示例项目

查看 `config.continuous.json` 获取完整配置示例。
