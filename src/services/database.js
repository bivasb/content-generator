const mongoose = require('mongoose');
const logger = require('../utils/logger');
const Post = require('../models/Post');
const Topic = require('../models/Topic');
const Analytics = require('../models/Analytics');

class DatabaseService {
    constructor() {
        this.isConnected = false;
    }

    async connect() {
        try {
            const mongoUri = process.env.MONGODB_URI;
            if (!mongoUri) {
                throw new Error('MONGODB_URI not configured');
            }

            await mongoose.connect(mongoUri);
            this.isConnected = true;
            logger.info('✅ Connected to MongoDB successfully');
            
            // Set up connection event listeners
            mongoose.connection.on('error', (error) => {
                logger.error('MongoDB connection error:', error);
            });

            mongoose.connection.on('disconnected', () => {
                logger.warn('MongoDB disconnected');
                this.isConnected = false;
            });

            return true;
        } catch (error) {
            logger.error('❌ Failed to connect to MongoDB:', error.message);
            this.isConnected = false;
            return false;
        }
    }

    async disconnect() {
        try {
            if (this.isConnected) {
                await mongoose.disconnect();
                this.isConnected = false;
                logger.info('Disconnected from MongoDB');
            }
        } catch (error) {
            logger.error('Error disconnecting from MongoDB:', error.message);
        }
    }

    async savePost(postData) {
        try {
            const post = new Post({
                topic: postData.topic,
                source: postData.source,
                style: postData.style,
                content: postData.content,
                hashtags: postData.hashtags,
                engagementScore: postData.engagement_score || 0,
                postedToLinkedIn: !!postData.shareId && !postData.mock,
                shareId: postData.shareId,
                shareUrl: postData.shareUrl,
                originalTopicData: postData.originalTopicData
            });

            const savedPost = await post.save();
            logger.info(`Post saved to MongoDB: ${savedPost._id}`);
            return savedPost;
        } catch (error) {
            logger.error('Error saving post to MongoDB:', error.message);
            throw error;
        }
    }

    async saveTopics(topics) {
        try {
            const topicDocs = topics.map(topic => ({
                title: topic.title,
                source: topic.source,
                url: topic.url,
                score: topic.score,
                comments: topic.comments,
                created: topic.created,
                rank: topic.rank,
                engagementScore: topic.engagement_score,
                aiKeywordsMatched: topic.aiKeywordsMatched || []
            }));

            // Use upsert to avoid duplicates
            const savedTopics = [];
            for (const topicData of topicDocs) {
                const topic = await Topic.findOneAndUpdate(
                    { url: topicData.url },
                    topicData,
                    { upsert: true, new: true }
                );
                savedTopics.push(topic);
            }

            logger.info(`${savedTopics.length} topics saved to MongoDB`);
            return savedTopics;
        } catch (error) {
            logger.error('Error saving topics to MongoDB:', error.message);
            throw error;
        }
    }

    async getUnusedTopics(limit = 20) {
        try {
            const topics = await Topic.find({ used: false })
                .sort({ engagementScore: -1, discovered: -1 })
                .limit(limit);
            
            return topics;
        } catch (error) {
            logger.error('Error fetching unused topics:', error.message);
            return [];
        }
    }

    async markTopicAsUsed(topicId) {
        try {
            await Topic.findByIdAndUpdate(topicId, {
                used: true,
                usedAt: new Date()
            });
        } catch (error) {
            logger.error('Error marking topic as used:', error.message);
        }
    }

    async getPostStats() {
        try {
            const totalPosts = await Post.countDocuments();
            const postsToLinkedIn = await Post.countDocuments({ postedToLinkedIn: true });
            const postsToCSVOnly = await Post.countDocuments({ postedToLinkedIn: false });
            
            const lastPost = await Post.findOne().sort({ timestamp: -1 });
            
            return {
                totalPosts,
                postsToLinkedIn,
                postsToCSVOnly,
                lastPost: lastPost?.timestamp || null
            };
        } catch (error) {
            logger.error('Error getting post stats:', error.message);
            return {
                totalPosts: 0,
                postsToLinkedIn: 0,
                postsToCSVOnly: 0,
                lastPost: null,
                error: error.message
            };
        }
    }

    async updateDailyAnalytics(stats) {
        try {
            const today = new Date();
            today.setHours(0, 0, 0, 0);

            const analytics = await Analytics.findOneAndUpdate(
                { date: today },
                {
                    $inc: {
                        postsGenerated: stats.postsGenerated || 0,
                        postsPublished: stats.postsPublished || 0,
                        postsFailed: stats.postsFailed || 0,
                        topicsResearched: stats.topicsResearched || 0
                    },
                    $set: {
                        sourceBreakdown: stats.sourceBreakdown || {},
                        styleBreakdown: stats.styleBreakdown || {},
                        averageEngagementScore: stats.averageEngagementScore || 0
                    }
                },
                { upsert: true, new: true }
            );

            return analytics;
        } catch (error) {
            logger.error('Error updating daily analytics:', error.message);
            throw error;
        }
    }

    async getAnalytics(days = 7) {
        try {
            const startDate = new Date();
            startDate.setDate(startDate.getDate() - days);
            startDate.setHours(0, 0, 0, 0);

            const analytics = await Analytics.find({
                date: { $gte: startDate }
            }).sort({ date: -1 });

            return analytics;
        } catch (error) {
            logger.error('Error getting analytics:', error.message);
            return [];
        }
    }

    async getRecentPosts(limit = 10) {
        try {
            const posts = await Post.find()
                .sort({ timestamp: -1 })
                .limit(limit)
                .select('timestamp topic source style postedToLinkedIn engagementScore');
            
            return posts;
        } catch (error) {
            logger.error('Error getting recent posts:', error.message);
            return [];
        }
    }

    async exportToCSV() {
        try {
            const posts = await Post.find().sort({ timestamp: -1 });
            
            const csvHeader = 'timestamp,topic,source,style,content,hashtags,engagement_score,posted_to_linkedin\n';
            const csvRows = posts.map(post => {
                const timestamp = post.timestamp.toISOString();
                const content = this.escapeCsvField(post.content);
                const hashtags = this.escapeCsvField(post.hashtags);
                const topic = this.escapeCsvField(post.topic);
                const source = this.escapeCsvField(post.source);
                const style = this.escapeCsvField(post.style);
                
                return `${timestamp},"${topic}","${source}","${style}","${content}","${hashtags}",${post.engagementScore},${post.postedToLinkedIn}`;
            }).join('\n');

            return csvHeader + csvRows;
        } catch (error) {
            logger.error('Error exporting to CSV:', error.message);
            throw error;
        }
    }

    escapeCsvField(field) {
        if (typeof field !== 'string') return '';
        return field.replace(/"/g, '""').replace(/\n/g, ' ').replace(/\r/g, ' ');
    }

    async getHealthCheck() {
        try {
            const dbState = mongoose.connection.readyState;
            const states = {
                0: 'disconnected',
                1: 'connected',
                2: 'connecting',
                3: 'disconnecting'
            };

            return {
                connected: this.isConnected,
                state: states[dbState] || 'unknown',
                dbName: mongoose.connection.name,
                host: mongoose.connection.host,
                collections: Object.keys(mongoose.connection.collections)
            };
        } catch (error) {
            return {
                connected: false,
                error: error.message
            };
        }
    }
}

module.exports = new DatabaseService();