const fs = require('fs');
const path = require('path');
const chalk = require('chalk');
const cliProgress = require('cli-progress');

class TaskManager {
  constructor(config = null, client = null, logFile = null) {
    this.config = config;
    this.client = client;
    this.logsDir = './logs';
    this.logFile = logFile; // 指定的日志文件路径
    this.tasks = null;
    this.multibar = null;
    this.progressBars = new Map();
    
    // 确保日志目录存在
    if (!fs.existsSync(this.logsDir)) {
      fs.mkdirSync(this.logsDir, { recursive: true });
    }
  }

  /**
   * 格式化当前时间为文件名
   * @returns {string} 格式: YYYYMMDD_HHMMSS
   */
  getFormattedTimestamp() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hour = String(now.getHours()).padStart(2, '0');
    const minute = String(now.getMinutes()).padStart(2, '0');
    const second = String(now.getSeconds()).padStart(2, '0');
    return `${year}${month}${day}_${hour}${minute}${second}`;
  }

  /**
   * 生成新的日志文件路径
   */
  generateLogFilePath() {
    const timestamp = this.getFormattedTimestamp();
    return path.join(this.logsDir, `task_${timestamp}.json`);
  }

  /**
   * 加载任务状态
   */
  loadState() {
    if (this.logFile && fs.existsSync(this.logFile)) {
      try {
        const data = fs.readFileSync(this.logFile, 'utf8');
        const state = JSON.parse(data);
        console.log(chalk.cyan(`📂 加载日志文件: ${this.logFile}\n`));
        return state;
      } catch (error) {
        console.error(chalk.red('❌ 日志文件损坏:'), error.message);
        process.exit(1);
      }
    }
    
    // 新建任务时创建新日志文件
    this.logFile = this.generateLogFilePath();
    console.log(chalk.cyan(`📝 创建新日志文件: ${this.logFile}\n`));
    return {
      createdAt: new Date().toISOString(),
      logFile: this.logFile,
      tasks: [],
      completed: 0,
      failed: 0
    };
  }

  /**
   * 保存任务状态
   */
  saveState() {
    if (!this.logFile) {
      console.error(chalk.red('❌ 日志文件路径未设置'));
      return;
    }
    
    // 更新时间戳
    this.tasks.updatedAt = new Date().toISOString();
    
    fs.writeFileSync(this.logFile, JSON.stringify(this.tasks, null, 2));
  }

  /**
   * 展开视频配置（根据 count 参数）
   */
  expandVideos(videos) {
    const expandedTasks = [];
    let taskIndex = 0;

    videos.forEach((video, videoIndex) => {
      const count = video.count || 1;
      
      for (let i = 0; i < count; i++) {
        expandedTasks.push({
          id: null,
          index: taskIndex++,
          videoIndex: videoIndex,
          copyIndex: i + 1,
          totalCopies: count,
          prompt: video.prompt,
          config: {
            prompt: video.prompt,
            url: video.url,
            localImagePath: video.localImagePath, // 支持本地图片路径
            aspectRatio: video.aspectRatio,
            duration: video.duration,
            size: video.size
          },
          status: 'pending',
          progress: 0,
          videoUrl: null,
          localPath: null,
          error: null,
          createdAt: new Date().toISOString()
        });
      }
    });

    return expandedTasks;
  }

  /**
   * 运行所有任务
   */
  async runTasks() {
    const videos = this.config.videos;
    const batchSize = this.config.batchSize || 3;
    const continuousMode = this.config.continuousMode || false;

    // 加载或初始化任务列表
    this.tasks = this.loadState();
    
    // 初始化任务列表
    if (this.tasks.tasks.length === 0) {
      this.tasks.tasks = this.expandVideos(videos);
      this.saveState();
    }

    console.log(chalk.blue('🚀 开始批量生成任务\n'));
    
    // 连续模式提示
    if (continuousMode) {
      console.log(chalk.yellow('🎬 连续模式: 串行生成，每个视频使用前一个的最后一帧'));
      console.log(chalk.green(`📋 总任务数: ${this.tasks.tasks.length}\n`));
    } else {
      console.log(chalk.green(`📋 总任务数: ${this.tasks.tasks.length} (来自 ${videos.length} 个配置)`));
      console.log(chalk.green(`⚡ 并发数: ${batchSize}\n`));
    }

    // 创建多行进度条
    this.multibar = new cliProgress.MultiBar({
      clearOnComplete: false,
      hideCursor: true,
      format: '{taskLabel} |{bar}| {percentage}% | {status}',
      barCompleteChar: '\u2588',
      barIncompleteChar: '\u2591',
      fps: 5,
      barsize: 30
    }, cliProgress.Presets.shades_classic);

    // 连续模式：串行处理
    if (continuousMode) {
      await this.runContinuousMode();
    } else {
      // 普通模式：批量并行处理
      await this.runBatchMode(batchSize);
    }

    // 停止所有进度条
    this.multibar.stop();
    this.showSummary();
  }

  /**
   * 连续模式：串行生成视频
   */
  async runContinuousMode() {
    let previousVideoPath = null;
    const framesDir = path.join(this.config.downloadDir, 'frames');
    
    // 确保帧目录存在
    if (!fs.existsSync(framesDir)) {
      fs.mkdirSync(framesDir, { recursive: true });
    }

    for (const task of this.tasks.tasks) {
      if (task.status === 'completed') {
        previousVideoPath = task.localPath;
        continue;
      }

      // 为任务创建进度条
      if (!this.progressBars.has(task.index)) {
        const bar = this.multibar.create(100, 0);
        this.progressBars.set(task.index, bar);
      }

      // 如果有前一个视频，截取最后一帧
      if (previousVideoPath && fs.existsSync(previousVideoPath)) {
        const framePath = path.join(framesDir, `frame_${task.index}.jpg`);
        
        try {
          await this.client.extractLastFrame(previousVideoPath, framePath);
          // 更新任务配置使用截取的帧
          task.config.localImagePath = framePath;
          task.config.isContinuation = true;
          this.saveState();
        } catch (error) {
          console.error(chalk.red(`❌ 截帧失败: ${error.message}`));
        }
      }

      // 处理任务
      await this.processTask(task);
      
      // 更新前一个视频路径
      if (task.status === 'completed' && task.localPath) {
        previousVideoPath = task.localPath;
      }
    }
  }

  /**
   * 普通模式：批量并行处理
   */
  async runBatchMode(batchSize) {
    for (let i = 0; i < this.tasks.tasks.length; i += batchSize) {
      const batch = this.tasks.tasks.slice(i, i + batchSize);
      const pendingBatch = batch.filter(t => t.status === 'pending' || t.status === 'running');
      
      if (pendingBatch.length > 0) {
        // 为每个任务创建进度条
        pendingBatch.forEach(task => {
          if (!this.progressBars.has(task.index)) {
            const bar = this.multibar.create(100, 0);
            this.progressBars.set(task.index, bar);
          }
        });

        await Promise.all(pendingBatch.map(task => this.processTask(task)));
      }
    }
  }


  /**
   * 处理单个任务
   */
  async processTask(task) {
    const bar = this.progressBars.get(task.index);
    
    // 构建任务标识
    let taskLabel = `[${task.index + 1}]`;
    if (task.totalCopies > 1) {
      taskLabel += `(${task.copyIndex}/${task.totalCopies})`;
    }
    taskLabel = taskLabel.padEnd(12);

    try {
      // 创建任务
      if (!task.id) {
        bar.update(0, {
          taskLabel: taskLabel,
          status: '创建任务...'
        });
        
        const result = await this.client.createTask(task.config);
        
        if (!result.success) {
          throw new Error(result.error);
        }
        
        task.id = result.id;
        task.status = 'running';
        this.saveState();
      }

      // 轮询结果
      bar.update(5, {
        taskLabel: taskLabel,
        status: '等待生成...'
      });
      
      const result = await this.client.pollResult(task.id, (progress, status) => {
        task.progress = progress;
        bar.update(progress, {
          taskLabel: taskLabel,
          status: `${status}`
        });
        this.saveState();
      });

      if (!result.success) {
        throw new Error(result.error);
      }

      // 下载视频
      task.videoUrl = result.data.results[0].url;
      
      // 创建任务独立文件夹
      const taskFolderName = path.basename(this.logFile, '.json'); // task_20241103_143052
      const taskDownloadDir = path.join(this.config.downloadDir, taskFolderName);
      
      // 确保任务文件夹存在
      if (!fs.existsSync(taskDownloadDir)) {
        fs.mkdirSync(taskDownloadDir, { recursive: true });
      }
      
      // 生成文件名 - 使用格式化时间
      const timestamp = this.getFormattedTimestamp();
      let filename;
      
      if (task.totalCopies > 1) {
        filename = `${timestamp}_copy${task.copyIndex}.mp4`;
      } else {
        filename = `${timestamp}.mp4`;
      }
      
      const downloadPath = path.join(taskDownloadDir, filename);
      
      bar.update(95, {
        taskLabel: taskLabel,
        status: '下载中...'
      });
      
      const downloaded = await this.client.downloadVideo(task.videoUrl, downloadPath);
      
      if (downloaded) {
        task.localPath = downloadPath;
        task.status = 'completed';
        task.completedAt = new Date().toISOString();
        this.tasks.completed++;
        
        bar.update(100, {
          taskLabel: taskLabel,
          status: chalk.green('✅ 完成')
        });
      } else {
        throw new Error('下载失败');
      }

    } catch (error) {
      task.status = 'failed';
      task.error = error.message;
      task.failedAt = new Date().toISOString();
      this.tasks.failed++;
      
      bar.update(0, {
        taskLabel: taskLabel,
        status: chalk.red(`❌ ${error.message}`)
      });
    }

    this.saveState();
  }

  /**
   * 恢复未完成的任务
   */
  async resumeTasks() {
    if (!this.logFile) {
      console.error(chalk.red('❌ 请指定日志文件'));
      console.log(chalk.yellow('\n使用方法: node index.js resume -l logs/task_YYYYMMDD_HHMMSS.json\n'));
      console.log(chalk.cyan('可用日志文件:'));
      this.listLogs();
      return;
    }

    // 加载任务状态
    this.tasks = this.loadState();

    const pendingTasks = this.tasks.tasks.filter(t => 
      t.status === 'pending' || t.status === 'running'
    );

    if (pendingTasks.length === 0) {
      console.log(chalk.yellow('✅ 该日志中没有需要恢复的任务，所有任务已完成'));
      this.showStatus();
      return;
    }

    console.log(chalk.blue(`🔄 发现 ${pendingTasks.length} 个未完成任务\n`));

    // 创建多行进度条
    this.multibar = new cliProgress.MultiBar({
      clearOnComplete: false,
      hideCursor: true,
      format: '{taskLabel} |{bar}| {percentage}% | {status}',
      barCompleteChar: '\u2588',
      barIncompleteChar: '\u2591',
      fps: 5,
      barsize: 30
    }, cliProgress.Presets.shades_classic);

    // 为每个任务创建进度条
    pendingTasks.forEach(task => {
      const bar = this.multibar.create(100, task.progress || 0);
      this.progressBars.set(task.index, bar);
    });

    // 按 batchSize 分批处理
    const batchSize = this.config.batchSize || 3;
    for (let i = 0; i < pendingTasks.length; i += batchSize) {
      const batch = pendingTasks.slice(i, i + batchSize);
      await Promise.all(batch.map(task => this.processTask(task)));
    }

    this.multibar.stop();
    this.showSummary();
  }

  /**
   * 列出所有日志文件
   */
  listLogs() {
    if (!fs.existsSync(this.logsDir)) {
      console.log(chalk.yellow('日志目录不存在'));
      return;
    }

    const files = fs.readdirSync(this.logsDir)
      .filter(f => f.startsWith('task_') && f.endsWith('.json'))
      .sort()
      .reverse(); // 最新的在前

    if (files.length === 0) {
      console.log(chalk.yellow('📂 暂无日志文件'));
      return;
    }

    console.log(chalk.blue('\n📂 可用日志文件:\n'));
    
    files.forEach((file, index) => {
      const filePath = path.join(this.logsDir, file);
      try {
        const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        const total = data.tasks.length;
        const completed = data.completed || 0;
        const failed = data.failed || 0;
        const pending = total - completed - failed;
        
        const status = pending > 0 ? chalk.yellow('⏳ 未完成') : chalk.green('✅ 已完成');
        const createdAt = new Date(data.createdAt).toLocaleString('zh-CN');
        
        console.log(chalk.cyan(`${index + 1}. ${file}`));
        console.log(`   创建时间: ${createdAt}`);
        console.log(`   任务状态: ${status} (总:${total} 完成:${completed} 失败:${failed} 待处理:${pending})`);
        console.log();
      } catch (error) {
        console.log(chalk.red(`${index + 1}. ${file} (损坏)`));
      }
    });
  }

  /**
   * 显示任务状态
   */
  showStatus() {
    if (!this.logFile) {
      console.log(chalk.yellow('请先指定日志文件'));
      return;
    }

    if (!this.tasks) {
      this.tasks = this.loadState();
    }

    console.log(chalk.blue('\n📊 任务状态统计\n'));
    console.log(`日志文件: ${this.logFile}`);
    console.log(`创建时间: ${new Date(this.tasks.createdAt).toLocaleString('zh-CN')}`);
    if (this.tasks.updatedAt) {
      console.log(`更新时间: ${new Date(this.tasks.updatedAt).toLocaleString('zh-CN')}`);
    }
    console.log();
    console.log(`总任务数: ${this.tasks.tasks.length}`);
    console.log(chalk.green(`✅ 已完成: ${this.tasks.completed}`));
    console.log(chalk.red(`❌ 失败: ${this.tasks.failed}`));
    console.log(chalk.yellow(`⏳ 进行中: ${this.tasks.tasks.filter(t => t.status === 'running').length}`));
    console.log(chalk.gray(`📝 待处理: ${this.tasks.tasks.filter(t => t.status === 'pending').length}\n`));

    // 显示详细列表
    this.tasks.tasks.forEach((task, idx) => {
      const statusIcon = {
        'completed': '✅',
        'failed': '❌',
        'running': '⏳',
        'pending': '📝'
      }[task.status] || '❓';

      let taskInfo = `${statusIcon} [${idx + 1}]`;
      if (task.totalCopies > 1) {
        taskInfo += ` (${task.copyIndex}/${task.totalCopies})`;
      }
      taskInfo += ` ${task.prompt.substring(0, 60)}`;
      
      console.log(taskInfo);
      
      if (task.error) {
        console.log(chalk.red(`   错误: ${task.error}`));
      }
      if (task.localPath) {
        const filename = path.basename(task.localPath);
        console.log(chalk.gray(`   文件: ${filename}`));
      }
    });
  }

  /**
   * 清理已完成的任务
   */
  cleanCompleted() {
    if (!this.logFile) {
      console.log(chalk.yellow('请先指定日志文件'));
      return;
    }

    if (!this.tasks) {
      this.tasks = this.loadState();
    }

    const beforeCount = this.tasks.tasks.length;
    this.tasks.tasks = this.tasks.tasks.filter(t => t.status !== 'completed');
    const removedCount = beforeCount - this.tasks.tasks.length;
    
    this.tasks.completed = 0;
    this.saveState();
    
    console.log(chalk.green(`✅ 已从 ${path.basename(this.logFile)} 清理 ${removedCount} 个已完成任务`));
  }

  /**
   * 删除日志文件
   */
  deleteLog(logFile) {
    if (!logFile) {
      console.log(chalk.yellow('请指定要删除的日志文件'));
      return;
    }

    if (!fs.existsSync(logFile)) {
      console.log(chalk.red(`日志文件不存在: ${logFile}`));
      return;
    }

    try {
      fs.unlinkSync(logFile);
      console.log(chalk.green(`✅ 已删除日志文件: ${logFile}`));
    } catch (error) {
      console.log(chalk.red(`❌ 删除失败: ${error.message}`));
    }
  }

  /**
   * 显示任务汇总
   */
  showSummary() {
    console.log(chalk.blue('\n' + '='.repeat(60)));
    console.log(chalk.blue('📊 任务执行完成\n'));
    console.log(chalk.cyan(`日志文件: ${path.basename(this.logFile)}`));
    console.log(chalk.green(`✅ 成功: ${this.tasks.completed}`));
    console.log(chalk.red(`❌ 失败: ${this.tasks.failed}`));
    console.log(chalk.blue('='.repeat(60) + '\n'));
    
    // 显示已完成任务的文件列表
    if (this.tasks.completed > 0) {
      console.log(chalk.cyan('已下载的视频文件:\n'));
      this.tasks.tasks
        .filter(t => t.status === 'completed' && t.localPath)
        .forEach((task, idx) => {
          const filename = path.basename(task.localPath);
          console.log(chalk.gray(`  ${idx + 1}. ${filename}`));
        });
      console.log();
    }
  }
}

module.exports = TaskManager;
