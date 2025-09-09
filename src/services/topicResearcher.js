const axios = require('axios');
const cheerio = require('cheerio');
const logger = require('../utils/logger');

class TopicResearcher {
    constructor() {
        this.sources = [
            {
                name: 'Reddit ML',
                url: 'https://www.reddit.com/r/MachineLearning/hot.json',
                type: 'reddit'
            },
            {
                name: 'Hacker News',
                url: 'https://hacker-news.firebaseio.com/v0/topstories.json',
                type: 'hackernews'
            },
            {
                name: 'ArXiv CS.AI',
                url: 'https://arxiv.org/list/cs.AI/recent',
                type: 'arxiv'
            }
        ];
        
        this.aiKeywords = [
            'artificial intelligence', 'machine learning', 'deep learning',
            'neural network', 'transformer', 'GPT', 'LLM', 'generative AI',
            'computer vision', 'NLP', 'reinforcement learning', 'AI research',
            'chatbot', 'automation', 'data science', 'pytorch', 'tensorflow',
            'openai', 'anthropic', 'google ai', 'microsoft ai', 'meta ai'
        ];
    }

    async getTrendingTopics() {
        const allTopics = [];
        
        for (const source of this.sources) {
            try {
                const topics = await this.scrapeSource(source);
                allTopics.push(...topics);
                logger.info(`Scraped ${topics.length} topics from ${source.name}`);
            } catch (error) {
                logger.error(`Error scraping ${source.name}:`, error.message);
            }
        }

        const rankedTopics = this.rankAndFilterTopics(allTopics);
        
        logger.info(`📋 Final ranked topics (${rankedTopics.length}):`);
        rankedTopics.slice(0, 5).forEach((topic, i) => {
            logger.info(`   ${i + 1}. "${topic.title}" (${topic.source}) - Score: ${topic.engagement_score}`);
        });
        
        return rankedTopics;
    }

    async scrapeSource(source) {
        switch (source.type) {
            case 'reddit':
                return await this.scrapeReddit(source.url);
            case 'hackernews':
                return await this.scrapeHackerNews();
            case 'arxiv':
                return await this.scrapeArxiv(source.url);
            default:
                return [];
        }
    }

    async scrapeReddit(url) {
        try {
            const response = await axios.get(url, {
                headers: { 'User-Agent': 'LinkedIn-AI-Agent/1.0' }
            });
            
            const posts = response.data.data.children;
            return posts.map(post => ({
                title: post.data.title,
                score: post.data.score,
                url: `https://reddit.com${post.data.permalink}`,
                source: 'Reddit',
                comments: post.data.num_comments,
                created: new Date(post.data.created_utc * 1000)
            })).filter(post => this.isAIRelated(post.title));
        } catch (error) {
            logger.error('Reddit scraping error:', error.message);
            return [];
        }
    }

    async scrapeHackerNews() {
        try {
            const topStoriesResponse = await axios.get('https://hacker-news.firebaseio.com/v0/topstories.json');
            const topStoryIds = topStoriesResponse.data.slice(0, 50);
            
            const stories = [];
            for (const id of topStoryIds) {
                try {
                    const storyResponse = await axios.get(`https://hacker-news.firebaseio.com/v0/item/${id}.json`);
                    const story = storyResponse.data;
                    
                    if (story && story.title && this.isAIRelated(story.title)) {
                        stories.push({
                            title: story.title,
                            score: story.score || 0,
                            url: story.url || `https://news.ycombinator.com/item?id=${id}`,
                            source: 'Hacker News',
                            comments: story.descendants || 0,
                            created: new Date(story.time * 1000)
                        });
                    }
                } catch (error) {
                    continue;
                }
            }
            
            return stories;
        } catch (error) {
            logger.error('Hacker News scraping error:', error.message);
            return [];
        }
    }

    async scrapeArxiv(url) {
        try {
            const response = await axios.get(url);
            const $ = cheerio.load(response.data);
            const papers = [];
            
            $('dl dt').each((i, element) => {
                const titleElement = $(element).next('dd').find('.list-title');
                const title = titleElement.text().replace('Title: ', '').trim();
                
                if (title && this.isAIRelated(title)) {
                    const id = $(element).find('a[title="Abstract"]').attr('href');
                    papers.push({
                        title: title,
                        score: 1,
                        url: `https://arxiv.org${id}`,
                        source: 'ArXiv',
                        comments: 0,
                        created: new Date()
                    });
                }
            });
            
            return papers;
        } catch (error) {
            logger.error('ArXiv scraping error:', error.message);
            return [];
        }
    }

    isAIRelated(title) {
        const lowerTitle = title.toLowerCase();
        return this.aiKeywords.some(keyword => 
            lowerTitle.includes(keyword.toLowerCase())
        );
    }

    rankAndFilterTopics(topics) {
        return topics
            .sort((a, b) => {
                const scoreA = a.score + (a.comments * 0.1);
                const scoreB = b.score + (b.comments * 0.1);
                return scoreB - scoreA;
            })
            .slice(0, 20)
            .map((topic, index) => ({
                ...topic,
                rank: index + 1,
                engagement_score: topic.score + (topic.comments * 0.1)
            }));
    }

    async getTopicDetails(topic) {
        try {
            if (topic.url.includes('arxiv.org')) {
                return await this.getArxivDetails(topic.url);
            } else if (topic.url.includes('reddit.com')) {
                return await this.getRedditDetails(topic.url);
            }
            
            return { summary: topic.title, key_points: [] };
        } catch (error) {
            logger.error('Error getting topic details:', error.message);
            return { summary: topic.title, key_points: [] };
        }
    }

    async getArxivDetails(url) {
        try {
            const response = await axios.get(url);
            const $ = cheerio.load(response.data);
            
            const abstract = $('.abstract').text().replace('Abstract: ', '').trim();
            return {
                summary: abstract,
                key_points: this.extractKeyPoints(abstract)
            };
        } catch (error) {
            return { summary: '', key_points: [] };
        }
    }

    async getRedditDetails(url) {
        try {
            const jsonUrl = url.replace('reddit.com', 'reddit.com') + '.json';
            const response = await axios.get(jsonUrl, {
                headers: { 'User-Agent': 'LinkedIn-AI-Agent/1.0' }
            });
            
            const post = response.data[0].data.children[0].data;
            return {
                summary: post.selftext || post.title,
                key_points: this.extractKeyPoints(post.selftext || post.title)
            };
        } catch (error) {
            return { summary: '', key_points: [] };
        }
    }

    extractKeyPoints(text) {
        const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 20);
        return sentences.slice(0, 3).map(s => s.trim());
    }
}

module.exports = TopicResearcher;