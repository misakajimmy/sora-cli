// 配额管理模块
// 管理用户密码验证和每日使用限额

const fs = require('fs');
const path = require('path');

class QuotaManager {
  constructor() {
    this.usageFile = './usage.json';
    this.usage = this.loadUsage();
  }

  /**
   * 加载使用记录
   */
  loadUsage() {
    try {
      if (fs.existsSync(this.usageFile)) {
        const data = fs.readFileSync(this.usageFile, 'utf8');
        return JSON.parse(data);
      }
    } catch (error) {
      console.error('加载使用记录失败:', error.message);
    }
    return {};
  }

  /**
   * 保存使用记录
   */
  saveUsage() {
    try {
      fs.writeFileSync(this.usageFile, JSON.stringify(this.usage, null, 2));
    } catch (error) {
      console.error('保存使用记录失败:', error.message);
    }
  }

  /**
   * 获取今天的日期字符串 YYYY-MM-DD
   */
  getTodayKey() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  /**
   * 验证密码并获取配额信息
   * @param {string} password 密码
   * @param {Array} passwordConfigs 配置文件中的密码列表
   * @returns {Object} { valid, dailyLimit, used, remaining, description }
   */
  validatePassword(password, passwordConfigs) {
    // 查找密码配置
    const config = passwordConfigs.find(p => p.password === password);
    if (!config) {
      return { valid: false, error: '密码错误' };
    }

    const today = this.getTodayKey();
    const key = `${password}_${today}`;

    // 获取今日使用量
    const used = this.usage[key] || 0;
    const remaining = config.dailyLimit - used;

    return {
      valid: true,
      password: password,
      dailyLimit: config.dailyLimit,
      used: used,
      remaining: remaining,
      description: config.description || ''
    };
  }

  /**
   * 检查是否还有剩余配额
   * @param {string} password 密码
   * @param {Array} passwordConfigs 配置文件中的密码列表
   * @returns {boolean}
   */
  hasQuota(password, passwordConfigs) {
    const result = this.validatePassword(password, passwordConfigs);
    return result.valid && result.remaining > 0;
  }

  /**
   * 消耗配额
   * @param {string} password 密码
   * @param {number} count 消耗数量（默认1）
   * @returns {boolean} 是否成功
   */
  consumeQuota(password, count = 1) {
    const today = this.getTodayKey();
    const key = `${password}_${today}`;

    if (!this.usage[key]) {
      this.usage[key] = 0;
    }

    this.usage[key] += count;
    this.saveUsage();

    return true;
  }

  /**
   * 获取用户配额信息
   * @param {string} password 密码
   * @param {Array} passwordConfigs 配置文件中的密码列表
   * @returns {Object} 配额信息
   */
  getQuotaInfo(password, passwordConfigs) {
    return this.validatePassword(password, passwordConfigs);
  }

  /**
   * 清理过期数据（保留最近7天）
   */
  cleanupOldData() {
    const today = new Date();
    const sevenDaysAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
    
    const keys = Object.keys(this.usage);
    let cleaned = 0;

    keys.forEach(key => {
      // 提取日期部分 password_YYYY-MM-DD
      const parts = key.split('_');
      if (parts.length >= 2) {
        const dateStr = parts[parts.length - 1];
        try {
          const recordDate = new Date(dateStr);
          if (recordDate < sevenDaysAgo) {
            delete this.usage[key];
            cleaned++;
          }
        } catch (e) {
          // 忽略无效日期
        }
      }
    });

    if (cleaned > 0) {
      this.saveUsage();
      console.log(`清理了 ${cleaned} 条过期记录`);
    }
  }
}

module.exports = QuotaManager;
