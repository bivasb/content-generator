const fs = require('fs').promises;
const path = require('path');
const logger = require('./logger');

class Helpers {
    static async ensureDirectory(dirPath) {
        try {
            await fs.access(dirPath);
        } catch {
            await fs.mkdir(dirPath, { recursive: true });
            logger.info(`Created directory: ${dirPath}`);
        }
    }

    static async saveToFile(data, filename, directory = 'data') {
        try {
            const dataDir = path.join(__dirname, '../..', directory);
            await this.ensureDirectory(dataDir);
            
            const filePath = path.join(dataDir, filename);
            const jsonData = JSON.stringify(data, null, 2);
            
            await fs.writeFile(filePath, jsonData, 'utf8');
            logger.info(`Data saved to: ${filePath}`);
            return filePath;
        } catch (error) {
            logger.error('Error saving file:', error.message);
            throw error;
        }
    }

    static async loadFromFile(filename, directory = 'data') {
        try {
            const filePath = path.join(__dirname, '../..', directory, filename);
            const data = await fs.readFile(filePath, 'utf8');
            return JSON.parse(data);
        } catch (error) {
            if (error.code === 'ENOENT') {
                logger.warn(`File not found: ${filename}`);
                return null;
            }
            logger.error('Error loading file:', error.message);
            throw error;
        }
    }

    static sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    static formatTimestamp(date = new Date()) {
        return date.toISOString().replace(/[:.]/g, '-');
    }

    static sanitizeFilename(filename) {
        return filename.replace(/[^a-z0-9.-]/gi, '_');
    }

    static truncateText(text, maxLength) {
        if (text.length <= maxLength) return text;
        return text.substring(0, maxLength - 3) + '...';
    }

    static extractHashtags(text) {
        const hashtagRegex = /#[\w]+/g;
        return text.match(hashtagRegex) || [];
    }

    static removeEmojis(text) {
        return text.replace(/[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]/gu, '');
    }

    static calculateReadingTime(text) {
        const wordsPerMinute = 200;
        const words = text.split(/\s+/).length;
        return Math.ceil(words / wordsPerMinute);
    }

    static isValidUrl(string) {
        try {
            new URL(string);
            return true;
        } catch {
            return false;
        }
    }

    static async retryAsync(fn, maxRetries = 3, delay = 1000) {
        let lastError;
        
        for (let i = 0; i < maxRetries; i++) {
            try {
                return await fn();
            } catch (error) {
                lastError = error;
                logger.warn(`Attempt ${i + 1} failed: ${error.message}`);
                
                if (i < maxRetries - 1) {
                    await this.sleep(delay * Math.pow(2, i));
                }
            }
        }
        
        throw lastError;
    }

    static calculateEngagementScore(post) {
        let score = 0;
        
        if (post.likes) score += post.likes * 1;
        if (post.comments) score += post.comments * 3;
        if (post.shares) score += post.shares * 5;
        if (post.views) score += post.views * 0.1;
        
        const hoursOld = (Date.now() - new Date(post.created).getTime()) / (1000 * 60 * 60);
        const timeDecay = Math.max(0.1, 1 - (hoursOld / 24));
        
        return Math.round(score * timeDecay);
    }

    static formatDuration(ms) {
        const seconds = Math.floor(ms / 1000);
        const minutes = Math.floor(seconds / 60);
        const hours = Math.floor(minutes / 60);
        
        if (hours > 0) return `${hours}h ${minutes % 60}m`;
        if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
        return `${seconds}s`;
    }

    static getRandomElement(array) {
        return array[Math.floor(Math.random() * array.length)];
    }

    static shuffleArray(array) {
        const shuffled = [...array];
        for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        return shuffled;
    }

    static validateEnvironment() {
        const required = [
            // No required API keys - fallback content generation available
        ];
        
        const optional = [
            'LINKEDIN_ACCESS_TOKEN',
            'LINKEDIN_PERSON_URN'
        ];
        
        const missing = required.filter(key => !process.env[key]);
        const missingOptional = optional.filter(key => !process.env[key]);
        
        if (missing.length > 0) {
            logger.error('Missing required environment variables:', missing);
            return false;
        }
        
        if (missingOptional.length > 0) {
            logger.warn('Optional LinkedIn credentials not configured. Will use CSV export mode.');
        }
        
        if (!process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY === 'your_openai_api_key_here') {
            logger.warn('OpenAI API key not configured. Will use template-based content generation.');
        }
        
        return true;
    }

    static async checkInternetConnection() {
        try {
            const axios = require('axios');
            const response = await axios.head('https://www.google.com', {
                timeout: 5000
            });
            return response.status === 200;
        } catch {
            return false;
        }
    }

    static createBackup(data, filename) {
        const timestamp = this.formatTimestamp();
        const backupFilename = `${filename}_backup_${timestamp}.json`;
        return this.saveToFile(data, backupFilename, 'backups');
    }

    static async getSystemStats() {
        const used = process.memoryUsage();
        const uptime = process.uptime();
        
        return {
            memory: {
                rss: Math.round(used.rss / 1024 / 1024),
                heapTotal: Math.round(used.heapTotal / 1024 / 1024),
                heapUsed: Math.round(used.heapUsed / 1024 / 1024),
                external: Math.round(used.external / 1024 / 1024)
            },
            uptime: this.formatDuration(uptime * 1000),
            nodeVersion: process.version,
            platform: process.platform
        };
    }
}

module.exports = Helpers;