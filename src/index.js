#!/usr/bin/env node

const config = require('./config/config');
const logger = require('./utils/logger');
const Helpers = require('./utils/helpers');
const database = require('./services/database');

const TopicResearcher = require('./services/topicResearcher');
const ContentGenerator = require('./services/contentGenerator');
const LinkedInPoster = require('./services/linkedinPoster');
const Scheduler = require('./services/scheduler');

class LinkedInAIAgent {
    constructor() {
        this.isRunning = false;
        this.startTime = new Date();
        
        this.topicResearcher = new TopicResearcher();
        this.contentGenerator = new ContentGenerator();
        this.linkedinPoster = new LinkedInPoster();
        this.scheduler = null;
        
        this.stats = {
            postsGenerated: 0,
            postsPublished: 0,
            postsFailed: 0,
            topicsResearched: 0
        };
        
        this.setupSignalHandlers();
    }

    async initialize() {
        try {
            logger.info('🚀 LinkedIn AI Agent starting up...');
            
            if (!Helpers.validateEnvironment()) {
                throw new Error('Environment validation failed');
            }
            
            const hasInternet = await Helpers.checkInternetConnection();
            if (!hasInternet) {
                logger.warn('⚠️  Internet connection not detected, continuing anyway...');
            }
            
            // Connect to MongoDB
            const dbConnected = await database.connect();
            if (!dbConnected) {
                logger.warn('⚠️  MongoDB connection failed, continuing with CSV fallback...');
            }
            
            await this.validateServices();
            
            this.scheduler = new Scheduler(
                this.topicResearcher,
                this.contentGenerator,
                this.linkedinPoster
            );
            
            logger.info('✅ LinkedIn AI Agent initialized successfully');
            logger.info(`📊 Configuration: ${config.posting.postsPerDay} posts/day at hours: ${config.posting.postingHours.join(', ')}`);
            
            return true;
        } catch (error) {
            logger.error('❌ Failed to initialize LinkedIn AI Agent:', error.message);
            return false;
        }
    }

    async validateServices() {
        logger.info('🔍 Validating services...');
        
        try {
            const linkedinValidation = await this.linkedinPoster.validateConnection();
            if (linkedinValidation.success) {
                if (linkedinValidation.mock) {
                    logger.info(`✅ LinkedIn running in CSV mode (credentials not configured)`);
                } else {
                    logger.info(`✅ LinkedIn connected: ${linkedinValidation.profile.firstName} ${linkedinValidation.profile.lastName}`);
                }
            } else {
                if (!linkedinValidation.mock) {
                    throw new Error(`LinkedIn validation failed: ${linkedinValidation.error}`);
                }
            }
        } catch (error) {
            logger.error('LinkedIn validation error:', error.message);
            logger.info('🔄 Continuing in CSV-only mode...');
        }
        
        try {
            logger.info('🔍 Testing topic research...');
            const testTopics = await this.topicResearcher.getTrendingTopics();
            if (testTopics.length > 0) {
                logger.info(`✅ Topic research working: Found ${testTopics.length} topics`);
                logger.info(`📝 Sample topics: ${testTopics.slice(0, 3).map(t => t.title).join(', ')}`);
                this.stats.topicsResearched += testTopics.length;
            } else {
                logger.warn('⚠️  No topics found during validation');
            }
        } catch (error) {
            logger.warn('⚠️  Topic research validation failed:', error.message);
        }
    }

    async start() {
        if (this.isRunning) {
            logger.warn('Agent is already running');
            return;
        }

        const initialized = await this.initialize();
        if (!initialized) {
            process.exit(1);
        }

        this.isRunning = true;
        logger.info('🎯 LinkedIn AI Agent is now running!');
        
        this.startStatusReporting();
        
        if (config.development.isDev) {
            await this.runDevelopmentMode();
        }
    }

    async runDevelopmentMode() {
        logger.info('🛠️  Development mode: Running immediate test...');
        
        try {
            const topics = await this.topicResearcher.getTrendingTopics();
            if (topics.length === 0) {
                logger.warn('No topics available for testing');
                return;
            }

            const testTopic = topics[0];
            logger.info(`📝 Generating test post for: ${testTopic.title}`);
            
            const post = await this.contentGenerator.generatePost(testTopic);
            this.stats.postsGenerated++;
            
            logger.info('📋 Generated post preview:');
            console.log('─'.repeat(50));
            console.log(post.content);
            console.log('');
            console.log(post.hashtags);
            console.log('─'.repeat(50));
            
            if (config.development.mockPosting) {
                logger.info('🎭 Mock posting enabled - post not actually published');
                this.stats.postsPublished++;
            } else {
                const result = await this.linkedinPoster.postToLinkedIn(post);
                if (result.success) {
                    this.stats.postsPublished++;
                    logger.info(`✅ Test post published: ${result.shareUrl}`);
                } else {
                    this.stats.postsFailed++;
                    logger.error(`❌ Test post failed: ${result.error}`);
                }
            }
        } catch (error) {
            logger.error('Development mode test failed:', error.message);
            this.stats.postsFailed++;
        }
    }

    startStatusReporting() {
        setInterval(() => {
            this.logStatus();
        }, 300000);
        
        setInterval(async () => {
            const systemStats = await Helpers.getSystemStats();
            logger.info('📊 System stats:', systemStats);
        }, 900000);
    }

    logStatus() {
        const uptime = Date.now() - this.startTime.getTime();
        const scheduleStatus = this.scheduler?.getScheduleStatus() || {};
        
        logger.info('📈 Agent Status Report:');
        logger.info(`   Uptime: ${Helpers.formatDuration(uptime)}`);
        logger.info(`   Posts Generated: ${this.stats.postsGenerated}`);
        logger.info(`   Posts Published: ${this.stats.postsPublished}`);
        logger.info(`   Posts Failed: ${this.stats.postsFailed}`);
        logger.info(`   Topics Researched: ${this.stats.topicsResearched}`);
        logger.info(`   Daily Posts: ${scheduleStatus.dailyPostCount || 0}/${scheduleStatus.postsPerDay || 0}`);
        logger.info(`   Cached Topics: ${scheduleStatus.cachedTopics || 0}`);
        logger.info(`   Scheduled Posts: ${scheduleStatus.scheduledPosts || 0}`);
    }

    async handleCommand(command, args = []) {
        switch (command.toLowerCase()) {
            case 'status':
                this.logStatus();
                break;
                
            case 'post':
                return await this.manualPost(args[0]);
                
            case 'preview':
                return await this.previewPosts(parseInt(args[0]) || 3);
                
            case 'research':
                return await this.manualResearch();
                
            case 'validate':
                return await this.validateServices();
                
            case 'stop':
                await this.stop();
                break;
                
            case 'csv':
                return await this.showCsvStats();
                
            case 'db':
                return await this.showDbStats();
                
            default:
                logger.info('Available commands: status, post, preview, research, validate, csv, db, stop');
        }
    }

    async manualPost(topic) {
        try {
            logger.info('📝 Generating manual post...');
            const result = await this.scheduler.manualPost(topic);
            
            if (result.success) {
                this.stats.postsPublished++;
                logger.info('✅ Manual post published successfully');
            } else {
                this.stats.postsFailed++;
                logger.error('❌ Manual post failed:', result.error);
            }
            
            return result;
        } catch (error) {
            logger.error('Manual post error:', error.message);
            this.stats.postsFailed++;
            return { success: false, error: error.message };
        }
    }

    async previewPosts(count = 3) {
        try {
            logger.info(`🔍 Generating ${count} post previews...`);
            
            // Debug: Check scheduler state
            const scheduleStatus = this.scheduler?.getScheduleStatus();
            logger.info(`📊 Scheduler status: ${JSON.stringify(scheduleStatus)}`);
            
            // Debug: Check if we need to fetch topics
            if (!scheduleStatus || scheduleStatus.cachedTopics === 0) {
                logger.info('🔄 No cached topics, fetching fresh topics for preview...');
                const freshTopics = await this.topicResearcher.getTrendingTopics();
                logger.info(`📝 Fresh topics fetched: ${freshTopics.length}`);
                if (freshTopics.length > 0) {
                    this.scheduler.cachedTopics = freshTopics;
                }
            }
            
            const previews = await this.scheduler.previewUpcomingPosts(count);
            
            if (previews.length === 0) {
                logger.warn('⚠️  No previews generated');
                return [];
            }
            
            previews.forEach((preview, index) => {
                console.log(`\n📋 Preview ${index + 1}:`);
                console.log('─'.repeat(40));
                console.log(preview.content);
                console.log('');
                console.log(preview.hashtags);
                console.log(`📊 Estimated reach: ${preview.estimated_reach}`);
                console.log('─'.repeat(40));
            });
            
            return previews;
        } catch (error) {
            logger.error('Preview generation failed:', error.message);
            return [];
        }
    }

    async manualResearch() {
        try {
            logger.info('🔍 Starting manual research...');
            const topics = await this.topicResearcher.getTrendingTopics();
            this.stats.topicsResearched += topics.length;
            
            logger.info(`✅ Research completed: Found ${topics.length} topics`);
            
            topics.slice(0, 5).forEach((topic, index) => {
                logger.info(`${index + 1}. ${topic.title} (${topic.source}) - Score: ${topic.engagement_score}`);
            });
            
            return topics;
        } catch (error) {
            logger.error('Manual research failed:', error.message);
            return [];
        }
    }

    async showCsvStats() {
        try {
            logger.info('📊 CSV Statistics:');
            const stats = await this.linkedinPoster.getCsvStats();
            
            logger.info(`📁 CSV File: ${stats.csvFilePath}`);
            logger.info(`📝 Total Posts: ${stats.totalPosts}`);
            logger.info(`✅ Published to LinkedIn: ${stats.postsToLinkedIn}`);
            logger.info(`📄 Saved to CSV Only: ${stats.postsToCSVOnly}`);
            
            if (stats.lastPost) {
                logger.info(`🕒 Last Post: ${new Date(stats.lastPost).toLocaleString()}`);
            }
            
            if (stats.postsToCSVOnly > 0) {
                logger.info(`\n💡 You have ${stats.postsToCSVOnly} posts ready to publish manually to LinkedIn!`);
                logger.info(`   Open the CSV file to copy and paste them to LinkedIn.`);
            }
            
            return stats;
        } catch (error) {
            logger.error('Error showing CSV stats:', error.message);
            return null;
        }
    }

    async showDbStats() {
        try {
            logger.info('📊 MongoDB Database Statistics:');
            
            const healthCheck = await database.getHealthCheck();
            logger.info(`🔗 Connection: ${healthCheck.connected ? 'Connected' : 'Disconnected'}`);
            logger.info(`📁 Database: ${healthCheck.dbName || 'N/A'}`);
            logger.info(`🏢 Host: ${healthCheck.host || 'N/A'}`);
            
            if (healthCheck.connected) {
                const stats = await database.getPostStats();
                logger.info(`📝 Total Posts: ${stats.totalPosts}`);
                logger.info(`✅ Published to LinkedIn: ${stats.postsToLinkedIn}`);
                logger.info(`📄 Saved to Database Only: ${stats.postsToCSVOnly}`);
                
                if (stats.lastPost) {
                    logger.info(`🕒 Last Post: ${new Date(stats.lastPost).toLocaleString()}`);
                }
                
                const recentPosts = await database.getRecentPosts(5);
                if (recentPosts.length > 0) {
                    logger.info(`\n📋 Recent Posts (${recentPosts.length}):`);
                    recentPosts.forEach((post, i) => {
                        const status = post.postedToLinkedIn ? '✅' : '📄';
                        logger.info(`   ${i + 1}. ${status} ${post.topic} (${post.source})`);
                    });
                }
            }
            
            return healthCheck;
        } catch (error) {
            logger.error('Error showing database stats:', error.message);
            return null;
        }
    }

    setupSignalHandlers() {
        const gracefulShutdown = async (signal) => {
            logger.info(`📡 Received ${signal}. Shutting down gracefully...`);
            await this.stop();
            process.exit(0);
        };

        process.on('SIGINT', gracefulShutdown);
        process.on('SIGTERM', gracefulShutdown);
        
        process.on('uncaughtException', (error) => {
            logger.error('Uncaught Exception:', error);
            this.stop().then(() => process.exit(1));
        });
        
        process.on('unhandledRejection', (reason, promise) => {
            logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
        });
    }

    async stop() {
        if (!this.isRunning) {
            return;
        }

        logger.info('🛑 Stopping LinkedIn AI Agent...');
        this.isRunning = false;
        
        try {
            if (this.scheduler) {
                this.scheduler.stop();
            }
            
            const finalStats = {
                ...this.stats,
                totalUptime: Date.now() - this.startTime.getTime(),
                shutdownTime: new Date().toISOString()
            };
            
            await Helpers.saveToFile(finalStats, `final_stats_${Helpers.formatTimestamp()}.json`);
            logger.info('📊 Final statistics saved');
            
            // Disconnect from MongoDB
            await database.disconnect();
            
            this.logStatus();
            logger.info('✅ LinkedIn AI Agent stopped gracefully');
        } catch (error) {
            logger.error('Error during shutdown:', error.message);
        }
    }
}

async function main() {
    const agent = new LinkedInAIAgent();
    
    if (process.argv.length > 2) {
        const command = process.argv[2];
        const args = process.argv.slice(3);
        
        await agent.initialize();
        await agent.handleCommand(command, args);
    } else {
        await agent.start();
    }
}

if (require.main === module) {
    main().catch(error => {
        console.error('Fatal error:', error);
        process.exit(1);
    });
}

module.exports = LinkedInAIAgent;