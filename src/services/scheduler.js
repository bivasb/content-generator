const cron = require('node-cron');
const logger = require('../utils/logger');

class Scheduler {
    constructor(topicResearcher, contentGenerator, linkedinPoster) {
        this.topicResearcher = topicResearcher;
        this.contentGenerator = contentGenerator;
        this.linkedinPoster = linkedinPoster;
        
        this.postsPerDay = parseInt(process.env.POSTS_PER_DAY) || 5;
        this.postingHours = (process.env.POSTING_HOURS || '9,12,15,18,21').split(',').map(h => parseInt(h));
        
        this.scheduledPosts = [];
        this.dailyPostCount = 0;
        this.lastResearchDate = null;
        this.cachedTopics = [];
        
        this.initializeSchedule();
    }

    initializeSchedule() {
        this.scheduleTopicResearch();
        this.schedulePostGeneration();
        this.schedulePosting();
        this.scheduleAnalytics();
        
        logger.info('Scheduler initialized with the following schedule:');
        logger.info(`- Posts per day: ${this.postsPerDay}`);
        logger.info(`- Posting hours: ${this.postingHours.join(', ')}`);
    }

    scheduleTopicResearch() {
        cron.schedule('0 8 * * *', async () => {
            logger.info('Starting daily topic research...');
            try {
                logger.info('📊 Starting scheduled topic research...');
                const topics = await this.topicResearcher.getTrendingTopics();
                this.cachedTopics = topics;
                this.lastResearchDate = new Date();
                logger.info(`Research completed. Found ${topics.length} trending topics`);
                logger.info(`📝 Cached topics count: ${this.cachedTopics.length}`);
                if (topics.length > 0) {
                    logger.info(`📋 First cached topic: "${topics[0].title}" (${topics[0].source})`);
                }
            } catch (error) {
                logger.error('Topic research failed:', error.message);
            }
        });

        cron.schedule('0 14 * * *', async () => {
            logger.info('Starting afternoon topic refresh...');
            try {
                const newTopics = await this.topicResearcher.getTrendingTopics();
                this.cachedTopics = [...this.cachedTopics, ...newTopics]
                    .sort((a, b) => b.engagement_score - a.engagement_score)
                    .slice(0, 30);
                logger.info(`Topic refresh completed. Total topics: ${this.cachedTopics.length}`);
            } catch (error) {
                logger.error('Topic refresh failed:', error.message);
            }
        });
    }

    schedulePostGeneration() {
        const generateTimes = this.postingHours.map(hour => `0 ${hour - 1} * * *`);
        
        generateTimes.forEach((cronTime, index) => {
            cron.schedule(cronTime, async () => {
                logger.info(`Generating post ${index + 1} for today...`);
                try {
                    const post = await this.generateNextPost();
                    if (post) {
                        this.scheduledPosts.push({
                            id: Date.now() + index,
                            post: post,
                            scheduledTime: new Date().setHours(this.postingHours[index], 0, 0, 0),
                            status: 'generated'
                        });
                        logger.info(`Post ${index + 1} generated and queued`);
                    }
                } catch (error) {
                    logger.error(`Post generation ${index + 1} failed:`, error.message);
                }
            });
        });
    }

    schedulePosting() {
        this.postingHours.forEach(hour => {
            cron.schedule(`0 ${hour} * * *`, async () => {
                logger.info(`Attempting to post at ${hour}:00...`);
                await this.executeScheduledPost();
            });
        });

        cron.schedule('0 0 * * *', () => {
            this.dailyPostCount = 0;
            this.scheduledPosts = this.scheduledPosts.filter(p => p.status === 'generated');
            logger.info('Daily post count reset');
        });
    }

    scheduleAnalytics() {
        cron.schedule('0 20 * * *', async () => {
            logger.info('Running daily analytics...');
            await this.runDailyAnalytics();
        });

        cron.schedule('0 9 * * 1', async () => {
            logger.info('Running weekly analytics...');
            await this.runWeeklyAnalytics();
        });
    }

    async generateNextPost() {
        if (this.cachedTopics.length === 0) {
            logger.warn('No cached topics available, fetching fresh topics...');
            this.cachedTopics = await this.topicResearcher.getTrendingTopics();
        }

        if (this.cachedTopics.length === 0) {
            logger.error('No topics available for content generation');
            return null;
        }

        const topic = this.cachedTopics.shift();
        
        try {
            return await Promise.race([
                this.contentGenerator.generatePost(topic),
                new Promise((_, reject) => 
                    setTimeout(() => reject(new Error('Content generation timeout')), 45000)
                )
            ]);
        } catch (error) {
            logger.error('Content generation failed:', error.message);
            return null;
        }
    }

    async executeScheduledPost() {
        if (this.dailyPostCount >= this.postsPerDay) {
            logger.info('Daily post limit reached, skipping...');
            return;
        }

        const nextPost = this.scheduledPosts.find(p => p.status === 'generated');
        if (!nextPost) {
            logger.warn('No posts available for posting, generating on demand...');
            const post = await this.generateNextPost();
            if (!post) {
                logger.error('Failed to generate post on demand');
                return;
            }
            nextPost.post = post;
        }

        try {
            const result = await this.linkedinPoster.postToLinkedIn(nextPost.post);
            
            if (result.success) {
                nextPost.status = 'posted';
                nextPost.postedTime = new Date();
                nextPost.shareId = result.shareId;
                this.dailyPostCount++;
                
                logger.info(`Post successfully published! Daily count: ${this.dailyPostCount}/${this.postsPerDay}`);
                logger.info(`Topic: ${nextPost.post.topic}`);
                logger.info(`Style: ${nextPost.post.style}`);
            } else {
                nextPost.status = 'failed';
                nextPost.error = result.error;
                logger.error('Post publishing failed:', result.error);
            }
        } catch (error) {
            nextPost.status = 'failed';
            nextPost.error = error.message;
            logger.error('Unexpected error during posting:', error.message);
        }
    }

    async runDailyAnalytics() {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        const todaysPosts = this.scheduledPosts.filter(p => {
            return p.postedTime && new Date(p.postedTime) >= today;
        });

        logger.info(`Daily Analytics Summary for ${today.toDateString()}:`);
        logger.info(`- Posts scheduled: ${todaysPosts.length}`);
        logger.info(`- Posts published: ${todaysPosts.filter(p => p.status === 'posted').length}`);
        logger.info(`- Posts failed: ${todaysPosts.filter(p => p.status === 'failed').length}`);

        const styleBreakdown = todaysPosts.reduce((acc, post) => {
            const style = post.post?.style || 'unknown';
            acc[style] = (acc[style] || 0) + 1;
            return acc;
        }, {});

        logger.info('- Style breakdown:', styleBreakdown);

        for (const post of todaysPosts.filter(p => p.shareId)) {
            try {
                const analytics = await this.linkedinPoster.getPostAnalytics(post.shareId);
                if (analytics.success) {
                    logger.info(`  Post "${post.post.topic}" analytics retrieved`);
                }
            } catch (error) {
                logger.error(`Analytics fetch failed for post: ${error.message}`);
            }
        }
    }

    async runWeeklyAnalytics() {
        const weekAgo = new Date();
        weekAgo.setDate(weekAgo.getDate() - 7);

        const weeklyPosts = this.scheduledPosts.filter(p => {
            return p.postedTime && new Date(p.postedTime) >= weekAgo;
        });

        logger.info(`Weekly Analytics Summary:`);
        logger.info(`- Total posts published: ${weeklyPosts.filter(p => p.status === 'posted').length}`);
        logger.info(`- Success rate: ${(weeklyPosts.filter(p => p.status === 'posted').length / weeklyPosts.length * 100).toFixed(1)}%`);
        
        const topSources = weeklyPosts.reduce((acc, post) => {
            const source = post.post?.source || 'unknown';
            acc[source] = (acc[source] || 0) + 1;
            return acc;
        }, {});

        logger.info('- Top content sources:', topSources);
    }

    getScheduleStatus() {
        return {
            postsPerDay: this.postsPerDay,
            postingHours: this.postingHours,
            dailyPostCount: this.dailyPostCount,
            scheduledPosts: this.scheduledPosts.length,
            cachedTopics: this.cachedTopics.length,
            lastResearchDate: this.lastResearchDate
        };
    }

    async manualPost(topic = null) {
        try {
            let post;
            if (topic) {
                post = await this.contentGenerator.generatePost(topic);
            } else {
                post = await this.generateNextPost();
            }

            if (!post) {
                logger.error('Failed to generate manual post');
                return { success: false, error: 'Content generation failed' };
            }

            const result = await this.linkedinPoster.postToLinkedIn(post);
            
            if (result.success) {
                this.dailyPostCount++;
                logger.info('Manual post published successfully');
            }
            
            return result;
        } catch (error) {
            logger.error('Manual post failed:', error.message);
            return { success: false, error: error.message };
        }
    }

    async previewUpcomingPosts(count = 3) {
        const previews = [];
        
        if (this.cachedTopics.length === 0) {
            logger.warn('No cached topics available for preview');
            return previews;
        }
        
        for (let i = 0; i < count && i < this.cachedTopics.length; i++) {
            try {
                logger.info(`Generating preview ${i + 1}/${count}...`);
                const topic = this.cachedTopics[i];
                
                // Add timeout for each post generation
                const post = await Promise.race([
                    this.contentGenerator.generatePost(topic),
                    new Promise((_, reject) => 
                        setTimeout(() => reject(new Error('Post generation timeout')), 45000)
                    )
                ]);
                
                const preview = this.linkedinPoster.generatePostPreview(post);
                previews.push(preview);
                
                // Add delay between generations to avoid rate limits
                if (i < count - 1) {
                    await new Promise(resolve => setTimeout(resolve, 1000));
                }
            } catch (error) {
                logger.error(`Preview ${i + 1} generation failed:`, error.message);
                // Continue with next preview instead of stopping
            }
        }
        
        return previews;
    }

    stop() {
        logger.info('Scheduler stopped');
    }
}

module.exports = Scheduler;