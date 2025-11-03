const axios = require('axios');
const chalk = require('chalk');
const fs = require('fs');
const FormData = require('form-data');
const path = require('path');
const ffmpeg = require('fluent-ffmpeg');

class SoraClient {
  constructor(config) {
    this.apiKey = config.apiKey;
    this.apiHost = config.apiHost;
    this.uploadHost = config.uploadHost || 'https://api.grsai.com';
    this.authorization = config.authorization;
    this.retryLimit = config.retryLimit || 3;
    this.pollInterval = config.pollInterval || 5000;
    
    this.client = axios.create({
      baseURL: this.apiHost,
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`
      }
    });
  }

  /**
   * 截取视频最后一帧
   * @param {string} videoPath 视频文件路径
   * @param {string} outputPath 输出图片路径
   * @returns {Promise<boolean>}
   */
  async extractLastFrame(videoPath, outputPath) {
    return new Promise((resolve, reject) => {
      console.log(chalk.cyan(`🎬 截取视频最后一帧: ${path.basename(videoPath)}`));
      
      // 确保输出目录存在
      const dir = path.dirname(outputPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      ffmpeg(videoPath)
        .on('end', () => {
          console.log(chalk.green(`✅ 截帧完成: ${path.basename(outputPath)}`));
          resolve(true);
        })
        .on('error', (err) => {
          console.error(chalk.red(`❌ 截帧失败: ${err.message}`));
          reject(err);
        })
        .screenshots({
          timestamps: ['99%'], // 截取最后一帧（99%位置）
          filename: path.basename(outputPath),
          folder: path.dirname(outputPath),
          size: '1920x1080'
        });
    });
  }

  /**
   * 处理提示词
   * @param {string} prompt 原始提示词
   * @param {boolean} hasImage 是否使用参考图片
   * @param {boolean} isContinuation 是否为连续模式
   * @returns {string} 处理后的提示词
   */
  processPrompt(prompt, hasImage, isContinuation) {
    let processedPrompt = prompt;
    
    if (hasImage) {
      if (isContinuation) {
        // 连续模式：接着图片继续生成
        processedPrompt = `接着图片继续生成。${processedPrompt}`;
      } else {
        // 普通模式：不要以图片作为开头
        processedPrompt = `不要以图片作为开头。${processedPrompt}`;
      }
    }
    
    return processedPrompt;
  }

  /**
   * 上传图片文件
   * @param {string} filePath 本地文件路径
   * @returns {Promise<Object>} 返回上传后的 URL
   */
  async uploadImage(filePath) {
    try {
      // 检查文件是否存在
      if (!fs.existsSync(filePath)) {
        throw new Error(`文件不存在: ${filePath}`);
      }

      // 检查是否配置了 authorization
      if (!this.authorization) {
        throw new Error('未配置 authorization，无法上传图片');
      }

      const formData = new FormData();
      formData.append('file', fs.createReadStream(filePath), {
        filename: path.basename(filePath),
        contentType: this.getContentType(filePath)
      });

      const response = await axios.post(
        `${this.uploadHost}/client/resource/uploadFile`,
        formData,
        {
          headers: {
            ...formData.getHeaders(),
            'authorization': this.authorization,
            'accept': '*/*',
            'cache-control': 'no-cache',
            'pragma': 'no-cache'
          }
        }
      );

      if (response.data.code === 0) {
        console.log(chalk.green(`✅ 图片上传成功: ${path.basename(filePath)}`));
        return {
          success: true,
          url: response.data.data.url,
          key: response.data.data.key
        };
      } else {
        throw new Error(response.data.msg || '上传失败');
      }
    } catch (error) {
      console.error(chalk.red('❌ 图片上传失败:'), error.message);
      return {
        success: false,
        error: error.response?.data?.msg || error.message
      };
    }
  }

  /**
   * 根据文件扩展名获取 Content-Type
   */
  getContentType(filePath) {
    const ext = path.extname(filePath).toLowerCase();
    const types = {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.gif': 'image/gif',
      '.webp': 'image/webp',
      '.bmp': 'image/bmp'
    };
    return types[ext] || 'application/octet-stream';
  }

  /**
   * 创建视频生成任务
   * @param {Object} videoConfig 视频配置
   * @returns {Promise<Object>} 返回任务ID
   */
  async createTask(videoConfig) {
    try {
      let imageUrl = videoConfig.url;
      let finalPrompt = videoConfig.prompt;
      const isContinuation = videoConfig.isContinuation || false;
      
      // 如果有本地图片路径，先上传
      if (videoConfig.localImagePath) {
        console.log(chalk.cyan(`📤 上传参考图片: ${videoConfig.localImagePath}`));
        const uploadResult = await this.uploadImage(videoConfig.localImagePath);
        
        if (uploadResult.success) {
          imageUrl = uploadResult.url;
        } else {
          throw new Error(`图片上传失败: ${uploadResult.error}`);
        }
      }

      // 处理提示词
      const hasImage = !!(imageUrl || videoConfig.localImagePath);
      finalPrompt = this.processPrompt(finalPrompt, hasImage, isContinuation);

      if (hasImage) {
        console.log(chalk.gray(`📝 处理后的提示词: ${finalPrompt.substring(0, 80)}...`));
      }

      const response = await this.client.post('/v1/video/sora-video', {
        model: 'sora-2',
        prompt: finalPrompt,
        url: imageUrl || undefined,
        aspectRatio: videoConfig.aspectRatio || '16:9',
        duration: videoConfig.duration || 10,
        size: videoConfig.size || 'small',
        webHook: '-1',
        shutProgress: false
      });

      if (response.data.code === 0) {
        return {
          success: true,
          id: response.data.data.id
        };
      } else {
        throw new Error(response.data.msg || '创建任务失败');
      }
    } catch (error) {
      return {
        success: false,
        error: error.response?.data?.msg || error.message
      };
    }
  }

  /**
   * 轮询获取任务结果
   * @param {string} taskId 任务ID
   * @param {Function} progressCallback 进度回调函数
   * @returns {Promise<Object>} 返回任务结果
   */
  async pollResult(taskId, progressCallback = null) {
    let retries = 0;
    
    while (retries < this.retryLimit * 10) {
      try {
        const response = await this.client.post('/v1/draw/result', {
          id: taskId
        });

        if (response.data.code === 0) {
          const data = response.data.data;
          
          if (progressCallback) {
            progressCallback(data.progress, data.status);
          }

          if (data.status === 'succeeded') {
            return {
              success: true,
              data: data
            };
          }

          if (data.status === 'failed') {
            return {
              success: false,
              error: data.error || data.failure_reason
            };
          }

          await this.sleep(this.pollInterval);
        } else if (response.data.code === -22) {
          throw new Error('任务不存在');
        }
      } catch (error) {
        retries++;
        if (retries >= this.retryLimit) {
          return {
            success: false,
            error: error.response?.data?.msg || error.message
          };
        }
        await this.sleep(this.pollInterval);
      }
    }

    return {
      success: false,
      error: '轮询超时'
    };
  }

  /**
   * 下载视频
   * @param {string} url 视频URL
   * @param {string} savePath 保存路径
   * @returns {Promise<boolean>}
   */
  async downloadVideo(url, savePath) {
    try {
      const dir = path.dirname(savePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      const response = await axios({
        method: 'GET',
        url: url,
        responseType: 'stream'
      });

      const writer = fs.createWriteStream(savePath);
      response.data.pipe(writer);

      return new Promise((resolve, reject) => {
        writer.on('finish', () => resolve(true));
        writer.on('error', reject);
      });
    } catch (error) {
      console.error(chalk.red('下载失败:'), error.message);
      return false;
    }
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

module.exports = SoraClient;
