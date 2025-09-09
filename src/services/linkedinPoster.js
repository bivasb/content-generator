const axios = require('axios');
const fs = require('fs').promises;
const path = require('path');
const logger = require('../utils/logger');
const database = require('./database');

class LinkedInPoster {
    constructor() {
        this.baseURL = 'https://api.linkedin.com/v2';
        this.accessToken = process.env.LINKEDIN_ACCESS_TOKEN;
        this.personURN = process.env.LINKEDIN_PERSON_URN;
        
        if (!this.accessToken || !this.personURN) {
            logger.warn('LinkedIn credentials not configured. Posts will be saved to CSV file.');
        }
        
        this.csvFilePath = path.join(__dirname, '../../data/linkedin_posts.csv');
        this.initializeCsvFile();
        
        this.headers = {
            'Authorization': `Bearer ${this.accessToken}`,
            'Content-Type': 'application/json',
            'X-Restli-Protocol-Version': '2.0.0'
        };
    }

    async initializeCsvFile() {
        try {
            const dataDir = path.dirname(this.csvFilePath);
            await fs.mkdir(dataDir, { recursive: true });
            
            try {
                await fs.access(this.csvFilePath);
            } catch {
                const headers = 'timestamp,topic,source,style,content,hashtags,engagement_score,posted_to_linkedin\n';
                await fs.writeFile(this.csvFilePath, headers, 'utf8');
                logger.info(`Created CSV file: ${this.csvFilePath}`);
            }
        } catch (error) {
            logger.error('Error initializing CSV file:', error.message);
        }
    }

    async saveToCsv(postData, posted = false) {
        try {
            const timestamp = new Date().toISOString();
            const content = this.escapeCsvField(postData.content);
            const hashtags = this.escapeCsvField(postData.hashtags);
            const topic = this.escapeCsvField(postData.topic || 'Unknown');
            const source = this.escapeCsvField(postData.source || 'Unknown');
            const style = this.escapeCsvField(postData.style || 'Unknown');
            const engagementScore = postData.engagement_score || 0;
            
            const csvRow = `${timestamp},"${topic}","${source}","${style}","${content}","${hashtags}",${engagementScore},${posted}\n`;
            
            await fs.appendFile(this.csvFilePath, csvRow, 'utf8');
            logger.info(`Post saved to CSV: ${this.csvFilePath}`);
            
            return true;
        } catch (error) {
            logger.error('Error saving to CSV:', error.message);
            return false;
        }
    }

    escapeCsvField(field) {
        if (typeof field !== 'string') return '';
        return field.replace(/"/g, '""').replace(/\n/g, ' ').replace(/\r/g, ' ');
    }

    async postToLinkedIn(postData) {
        if (!this.accessToken || !this.personURN) {
            logger.info('LinkedIn credentials not configured. Saving post to database:');
            logger.info('─'.repeat(50));
            logger.info(postData.content);
            logger.info('');
            logger.info(postData.hashtags);
            logger.info('─'.repeat(50));
            
            try {
                const savedPost = await database.savePost({
                    ...postData,
                    shareId: 'mongo_' + Date.now(),
                    mock: true
                });
                
                // Also save to CSV as backup
                await this.saveToCsv(postData, false);
                
                return {
                    success: true,
                    shareId: savedPost._id.toString(),
                    shareUrl: `mongodb://post/${savedPost._id}`,
                    mock: true,
                    mongoSaved: true
                };
            } catch (error) {
                logger.error('Failed to save to MongoDB, falling back to CSV only');
                const csvSaved = await this.saveToCsv(postData, false);
                
                return {
                    success: true,
                    shareId: 'csv_' + Date.now(),
                    shareUrl: this.csvFilePath,
                    mock: true,
                    csvSaved: csvSaved,
                    mongoError: error.message
                };
            }
        }

        try {
            const shareData = this.buildSharePayload(postData);
            
            const response = await axios.post(
                `${this.baseURL}/shares`,
                shareData,
                { headers: this.headers }
            );

            if (response.status === 201) {
                logger.info('Post successfully published to LinkedIn');
                
                const result = {
                    success: true,
                    shareId: response.data.id,
                    shareUrl: `https://www.linkedin.com/feed/update/${response.data.id}`
                };
                
                // Save to MongoDB and CSV for record keeping
                try {
                    await database.savePost({
                        ...postData,
                        shareId: result.shareId,
                        shareUrl: result.shareUrl,
                        postedToLinkedIn: true
                    });
                    await this.saveToCsv(postData, true);
                } catch (error) {
                    logger.error('Failed to save post record:', error.message);
                }
                
                return result;
            }
        } catch (error) {
            logger.error('LinkedIn posting error:', error.response?.data || error.message);
            return { success: false, error: error.message };
        }
    }

    buildSharePayload(postData) {
        const fullContent = `${postData.content}\n\n${postData.hashtags}`;
        
        return {
            owner: this.personURN,
            text: {
                text: fullContent
            },
            distribution: {
                feedDistribution: "MAIN_FEED",
                targetEntities: [],
                thirdPartyDistributionChannels: []
            }
        };
    }

    async postWithMedia(postData, mediaUrl = null) {
        try {
            if (!mediaUrl) {
                return await this.postToLinkedIn(postData);
            }

            const mediaAsset = await this.uploadMedia(mediaUrl);
            if (!mediaAsset.success) {
                logger.warn('Media upload failed, posting without media');
                return await this.postToLinkedIn(postData);
            }

            const shareData = this.buildMediaSharePayload(postData, mediaAsset.urn);
            
            const response = await axios.post(
                `${this.baseURL}/shares`,
                shareData,
                { headers: this.headers }
            );

            if (response.status === 201) {
                logger.info('Post with media successfully published to LinkedIn');
                return {
                    success: true,
                    shareId: response.data.id,
                    shareUrl: `https://www.linkedin.com/feed/update/${response.data.id}`
                };
            }
        } catch (error) {
            logger.error('LinkedIn media posting error:', error.response?.data || error.message);
            return { success: false, error: error.message };
        }
    }

    async uploadMedia(mediaUrl) {
        try {
            const registerResponse = await axios.post(
                `${this.baseURL}/assets?action=registerUpload`,
                {
                    registerUploadRequest: {
                        owner: this.personURN,
                        recipes: ["urn:li:digitalmediaRecipe:feedshare-image"],
                        serviceRelationships: [{
                            relationshipType: "OWNER",
                            identifier: "urn:li:userGeneratedContent"
                        }]
                    }
                },
                { headers: this.headers }
            );

            const uploadUrl = registerResponse.data.value.uploadMechanism[
                'com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest'
            ].uploadUrl;
            
            const asset = registerResponse.data.value.asset;

            const mediaResponse = await axios.get(mediaUrl, { responseType: 'arraybuffer' });
            
            await axios.put(uploadUrl, mediaResponse.data, {
                headers: { 'Content-Type': 'application/octet-stream' }
            });

            return { success: true, urn: asset };
        } catch (error) {
            logger.error('Media upload error:', error.message);
            return { success: false, error: error.message };
        }
    }

    buildMediaSharePayload(postData, mediaUrn) {
        const fullContent = `${postData.content}\n\n${postData.hashtags}`;
        
        return {
            owner: this.personURN,
            text: {
                text: fullContent
            },
            content: {
                contentEntities: [{
                    entity: mediaUrn
                }],
                title: postData.topic || "AI/ML Update"
            },
            distribution: {
                feedDistribution: "MAIN_FEED",
                targetEntities: [],
                thirdPartyDistributionChannels: []
            }
        };
    }

    async validateConnection() {
        if (!this.accessToken || !this.personURN) {
            logger.info('LinkedIn credentials not configured. Running in mock mode.');
            return { 
                success: true, 
                mock: true,
                profile: {
                    id: 'mock_user',
                    firstName: 'Mock',
                    lastName: 'User'
                }
            };
        }

        try {
            const response = await axios.get(
                `${this.baseURL}/people/~`,
                { headers: this.headers }
            );
            
            if (response.status === 200) {
                logger.info('LinkedIn connection validated successfully');
                return { 
                    success: true, 
                    profile: {
                        id: response.data.id,
                        firstName: response.data.localizedFirstName,
                        lastName: response.data.localizedLastName
                    }
                };
            }
        } catch (error) {
            logger.warn('LinkedIn API not accessible, falling back to CSV mode');
            return { 
                success: true, 
                mock: true,
                profile: {
                    id: 'csv_user',
                    firstName: 'CSV',
                    lastName: 'Mode'
                }
            };
        }
    }

    async getPostAnalytics(shareId) {
        try {
            const response = await axios.get(
                `${this.baseURL}/shares/${shareId}`,
                { headers: this.headers }
            );
            
            return {
                success: true,
                data: {
                    shareId: shareId,
                    created: response.data.created,
                    lastModified: response.data.lastModified,
                    text: response.data.text?.text
                }
            };
        } catch (error) {
            logger.error('Analytics fetch error:', error.message);
            return { success: false, error: error.message };
        }
    }

    async schedulePost(postData, scheduledTime) {
        logger.info(`Post scheduled for ${scheduledTime}`);
        return {
            success: true,
            scheduled: true,
            scheduledTime: scheduledTime,
            postData: postData
        };
    }

    async batchPost(posts) {
        const results = [];
        
        for (let i = 0; i < posts.length; i++) {
            const post = posts[i];
            
            try {
                const result = await this.postToLinkedIn(post);
                results.push({
                    index: i,
                    post: post.topic || `Post ${i + 1}`,
                    result: result
                });
                
                await new Promise(resolve => setTimeout(resolve, 5000));
            } catch (error) {
                results.push({
                    index: i,
                    post: post.topic || `Post ${i + 1}`,
                    result: { success: false, error: error.message }
                });
            }
        }
        
        return results;
    }

    generatePostPreview(postData) {
        const preview = {
            content: postData.content,
            hashtags: postData.hashtags,
            style: postData.style,
            topic: postData.topic,
            source: postData.source,
            preview_url: null,
            character_count: (postData.content + '\n\n' + postData.hashtags).length,
            estimated_reach: this.estimateReach(postData)
        };
        
        return preview;
    }

    estimateReach(postData) {
        const baseReach = 100;
        const contentLength = postData.content.length;
        const hashtagCount = (postData.hashtags.match(/#/g) || []).length;
        const hasQuestion = postData.content.includes('?');
        
        let multiplier = 1;
        if (contentLength > 50 && contentLength < 200) multiplier += 0.2;
        if (hashtagCount >= 3 && hashtagCount <= 8) multiplier += 0.3;
        if (hasQuestion) multiplier += 0.2;
        if (postData.style === 'question-starter') multiplier += 0.3;
        
        return Math.round(baseReach * multiplier);
    }

    async getCsvStats() {
        try {
            // Get stats from MongoDB first
            const mongoStats = await database.getPostStats();
            
            // Also try to get CSV stats as backup
            let csvStats = { totalPosts: 0, postsToLinkedIn: 0, postsToCSVOnly: 0 };
            try {
                const csvContent = await fs.readFile(this.csvFilePath, 'utf8');
                const lines = csvContent.split('\n').filter(line => line.trim() && !line.startsWith('timestamp'));
                csvStats = {
                    totalPosts: lines.length,
                    postsToLinkedIn: lines.filter(line => line.endsWith(',true')).length,
                    postsToCSVOnly: lines.filter(line => line.endsWith(',false')).length
                };
            } catch (csvError) {
                logger.warn('CSV file not available:', csvError.message);
            }
            
            return {
                totalPosts: mongoStats.totalPosts || csvStats.totalPosts,
                postsToLinkedIn: mongoStats.postsToLinkedIn || csvStats.postsToLinkedIn,
                postsToCSVOnly: mongoStats.postsToCSVOnly || csvStats.postsToCSVOnly,
                csvFilePath: this.csvFilePath,
                lastPost: mongoStats.lastPost,
                source: mongoStats.totalPosts > 0 ? 'MongoDB' : 'CSV',
                mongoStats,
                csvStats
            };
        } catch (error) {
            logger.error('Error getting post stats:', error.message);
            return {
                totalPosts: 0,
                postsToLinkedIn: 0,
                postsToCSVOnly: 0,
                csvFilePath: this.csvFilePath,
                lastPost: null,
                error: error.message
            };
        }
    }

    async exportCsvToPlatform() {
        logger.info('CSV export feature - you can manually copy posts from CSV to LinkedIn');
        logger.info(`CSV file location: ${this.csvFilePath}`);
        
        const stats = await this.getCsvStats();
        logger.info(`Total posts in CSV: ${stats.totalPosts}`);
        logger.info(`Posts already published to LinkedIn: ${stats.postsToLinkedIn}`);
        logger.info(`Posts pending publication: ${stats.postsToCSVOnly}`);
        
        return stats;
    }
}

module.exports = LinkedInPoster;