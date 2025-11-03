#!/usr/bin/env node

const { program } = require('commander');
const chalk = require('chalk');
const SoraClient = require('./src/soraClient');
const TaskManager = require('./src/taskManager');
const fs = require('fs');
const path = require('path');

// 加载配置文件
function loadConfig(configPath = './config.json') {
  try {
    const configFile = fs.readFileSync(configPath, 'utf8');
    return JSON.parse(configFile);
  } catch (error) {
    console.error(chalk.red('❌ 配置文件加载失败:'), error.message);
    process.exit(1);
  }
}

program
  .name('sora-cli')
  .description('Sora2 API CLI 工具 - 批量生成和下载视频')
  .version('2.1.0');

program
  .command('server')
  .description('启动 Web 服务器模式')
  .option('-p, --port <port>', '端口号', '3000')
  .action((options) => {
    process.env.PORT = options.port;
    require('./server/index.js');
  });

program
  .command('start')
  .description('开始生成视频任务（自动创建新日志文件）')
  .option('-c, --config <path>', '配置文件路径', './config.json')
  .action(async (options) => {
    const config = loadConfig(options.config);
    const client = new SoraClient(config);
    const taskManager = new TaskManager(config, client);
    
    await taskManager.runTasks();
  });

program
  .command('resume')
  .description('恢复未完成的任务（需指定日志文件）')
  .option('-c, --config <path>', '配置文件路径', './config.json')
  .option('-l, --log <file>', '日志文件路径 (例: logs/task_20241101_143052.json)')
  .action(async (options) => {
    const config = loadConfig(options.config);
    const client = new SoraClient(config);
    const taskManager = new TaskManager(config, client, options.log);
    
    await taskManager.resumeTasks();
  });

program
  .command('list')
  .description('列出所有任务日志文件')
  .action(() => {
    const taskManager = new TaskManager();
    taskManager.listLogs();
  });

program
  .command('status')
  .description('查看指定日志文件的任务状态')
  .option('-l, --log <file>', '日志文件路径 (例: logs/task_20241101_143052.json)', '', String)
  .action((options) => {
    const taskManager = new TaskManager(null, null, options.log);
    taskManager.showStatus();
  });

program
  .command('clean')
  .description('清理指定日志文件中已完成的任务')
  .option('-l, --log <file>', '日志文件路径 (例: logs/task_20241101_143052.json)')
  .action((options) => {
    const taskManager = new TaskManager(null, null, options.log);
    taskManager.cleanCompleted();
  });

program
  .command('delete')
  .description('删除指定日志文件')
  .option('-l, --log <file>', '日志文件路径 (例: logs/task_20241101_143052.json)')
  .action((options) => {
    if (!options.log) {
      console.log(chalk.red('❌ 请使用 -l 参数指定要删除的日志文件'));
      return;
    }
    const taskManager = new TaskManager();
    taskManager.deleteLog(options.log);
  });

program.parse();
