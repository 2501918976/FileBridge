// src/utils/config.js
// src/utils/config.js，它将负责项目的配置加载、合并和管理。
/* 功能实现思路：
引入 Node.js 的 path 模块用于处理文件路径。
定义一个函数 loadConfig()，用于执行加载和合并逻辑。
通过 process.env.NODE_ENV 或配置中的 server.env 字段来确定当前环境。
使用 require() 同步加载 JSON 文件。 */

const path = require('path');

// 配置文件的根目录
const CONFIG_BASE_PATH = path.join(__dirname, '..', '..', 'config');


/**
 * 深度合并两个对象。
 * @param {object} target 目标对象
 * @param {object} source 源对象
 * @returns {object} 合并后的对象
 */
function deepMerge(target, source) {
    for (const key in source) {
        if (source.hasOwnProperty(key)) {
            const targetValue = target[key];
            const sourceValue = source[key];

            // 如果源值是对象且目标值也是对象，则递归合并
            if (sourceValue && typeof sourceValue === 'object' && !Array.isArray(sourceValue) &&
                targetValue && typeof targetValue === 'object' && !Array.isArray(targetValue)) {
                target[key] = deepMerge(targetValue, sourceValue);
            } else {
                // 否则直接覆盖
                target[key] = sourceValue;
            }
        }
    }
    return target;
}

/**
 * 加载并合并配置。
 * 优先级：环境配置 (如 dev.json) > 默认配置 (default.json)
 * @returns {object} 完整的配置对象
 */
function loadConfig() {
    try {
        // 1. 加载默认配置
        let config = require(path.join(CONFIG_BASE_PATH, 'default.json'));
        
        // 2. 确定当前环境
        // 优先使用环境变量，如果没有则使用 default.json 中定义的 development
        const env = process.env.NODE_ENV || config.server.env || 'development';
        
        // 3. 尝试加载环境特定配置
        const envConfigPath = path.join(CONFIG_BASE_PATH, `${env}.json`);
        
        try {
            const envConfig = require(envConfigPath);
            // 4. 合并配置，环境配置覆盖默认配置
            config = deepMerge(config, envConfig);
            // 确保 server.env 是实际加载的环境名
            config.server.env = env; 
            
        } catch (error) {
            // 如果找不到环境配置文件，则使用默认配置
            // console.warn(`Warning: Environment config file ${env}.json not found. Using default config.`);
            // 假设我们会在 logger 实现后处理这条警告
            config.server.env = env;
        }

        return config;

    } catch (error) {
        console.error("Fatal Error: Could not load default configuration file.");
        console.error(error);
        process.exit(1); // 配置加载失败是致命错误，退出程序
    }
}

// 导出配置加载函数
module.exports = loadConfig;