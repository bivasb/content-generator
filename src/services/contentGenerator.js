const OpenAI = require('openai');
const logger = require('../utils/logger');

class ContentGenerator {
    constructor() {
        this.apiKey = process.env.OPENAI_API_KEY;
        this.hasValidKey = this.apiKey && this.apiKey !== 'your_openai_api_key_here';
        
        if (this.hasValidKey) {
            logger.info(`🔑 OpenAI API key configured: ${this.apiKey.substring(0, 7)}...`);
            this.openai = new OpenAI({
                apiKey: this.apiKey
            });
        } else {
            logger.warn('⚠️  OpenAI API key not configured. Will use fallback content generation.');
        }
        
        this.postStyles = [
            'thought-leadership',
            'breaking-news',
            'educational',
            'question-starter',
            'trend-analysis'
        ];
        
        this.trendingHashtags = [
            '#ArtificialIntelligence', '#MachineLearning', '#AI', '#ML', '#DeepLearning',
            '#TechTrends', '#Innovation', '#DataScience', '#NeuralNetworks', '#AIResearch',
            '#GenerativeAI', '#LLM', '#OpenAI', '#TechNews', '#FutureOfWork',
            '#Automation', '#TechInnovation', '#DigitalTransformation', '#AIEthics',
            '#ComputerVision', '#NLP', '#Robotics', '#TechLeadership'
        ];
    }

    async generatePost(topic, style = null) {
        try {
            logger.info(`🎯 Starting post generation for: "${topic.title}" (${topic.source})`);
            const selectedStyle = style || this.getRandomStyle();
            logger.info(`📝 Using style: ${selectedStyle}`);
            
            // If no valid API key, use fallback
            if (!this.hasValidKey) {
                logger.info(`🔄 Using fallback content generation (no API key)`);
                return this.generateFallbackPost(topic, selectedStyle);
            }
            
            const prompt = this.buildPrompt(topic, selectedStyle);
            logger.info(`🤖 Calling OpenAI API...`);
            
            const response = await Promise.race([
                this.openai.chat.completions.create({
                    model: "gpt-3.5-turbo",
                    messages: [
                        {
                            role: "system",
                            content: "You are a CTO-level AI expert who shares insights in a warm, casual tone - like passing secrets in the breakroom or gossiping about fascinating discoveries. Sound like a professional who knows what they're talking about, not a dummy. Write like you're having a coffee chat with colleagues, mixing in the thoughtful wisdom of Geoffrey Hinton. Keep it SHORT! No emojis, no listicles, just genuine human conversation about AI/ML developments. Gossip-y is fine but maintain technical credibility and executive-level perspective."
                        },
                        {
                            role: "user",
                            content: prompt
                        }
                    ],
                    max_tokens: 500,
                    temperature: 0.7
                }),
                new Promise((_, reject) => 
                    setTimeout(() => reject(new Error('OpenAI API timeout after 30 seconds')), 30000)
                )
            ]);

            logger.info(`✅ OpenAI API response received`);
            
            if (!response.choices || !response.choices[0] || !response.choices[0].message) {
                throw new Error('Invalid response from OpenAI API');
            }

            const content = response.choices[0].message.content.trim();
            logger.info(`📝 Generated content length: ${content.length} characters`);
            
            const hashtags = this.generateHashtags(topic, content);
            logger.info(`🏷️ Generated hashtags: ${hashtags}`);
            
            return {
                content: content,
                hashtags: hashtags,
                style: selectedStyle,
                topic: topic.title,
                source: topic.source
            };
        } catch (error) {
            logger.error('Content generation error:', error.message);
            logger.error('Error details:', {
                name: error.name,
                status: error.status,
                code: error.code,
                type: error.type,
                param: error.param
            });
            
            if (error.response) {
                logger.error('API response:', error.response.data);
            }
            
            logger.info('🔄 Falling back to template-based content generation');
            return this.generateFallbackPost(topic, style);
        }
    }

    buildPrompt(topic, style) {
        const baseContext = `
Topic: ${topic.title}
Source: ${topic.source}
Engagement Score: ${topic.engagement_score}
URL: ${topic.url}
        `.trim();

        const stylePrompts = {
            'thought-leadership': `
Write a SHORT, warm LinkedIn post about this AI/ML topic that sounds like a CTO sharing insight over coffee. 
Sound professional and credible - you know what you're talking about. Share implications like insider knowledge.
Keep it under 120 words, no emojis, no bullet points. Start strong, end with a smart question.
Channel Geoffrey Hinton's depth but keep it conversational and brief.
            `,
            'breaking-news': `
Write SHORT about this AI/ML development like a CTO telling colleagues about something significant you just heard.
Sound like you have insider knowledge and technical credibility. Gossipy but not dumbed down.
Keep it under 100 words, no emojis. Focus on why this matters from an executive perspective.
            `,
            'educational': `
Explain this AI/ML concept SHORT and conversational like a CTO helping someone understand over lunch.
Sound knowledgeable and accessible - you're the expert but being friendly about it.
Keep it under 120 words, no emojis, no lists. Professional insight, casual delivery.
            `,
            'question-starter': `
Write SHORT about this AI/ML topic like a CTO starting a smart conversation at a conference break.
Sound credible and curious - you know the space but want others' perspectives.
Keep it under 100 words, no emojis. End with intelligent questions that show your expertise.
            `,
            'trend-analysis': `
Analyze this AI/ML trend SHORT like a CTO sharing observations with peer executives.
Sound like you understand the bigger picture and strategic implications.
Keep it under 120 words, no emojis. Professional insight with Hinton-level pattern recognition.
            `
        };

        return `${baseContext}\n\nStyle: ${style}\n\n${stylePrompts[style]}`;
    }

    generateHashtags(topic, content) {
        const contentLower = content.toLowerCase();
        const topicLower = topic.title.toLowerCase();
        
        const relevantHashtags = this.trendingHashtags.filter(hashtag => {
            const hashtagLower = hashtag.toLowerCase();
            return contentLower.includes(hashtagLower.slice(1)) || 
                   topicLower.includes(hashtagLower.slice(1));
        });

        const specificHashtags = this.extractSpecificHashtags(topic, content);
        
        const allHashtags = [...new Set([...relevantHashtags, ...specificHashtags])];
        
        return allHashtags.slice(0, 8).join(' ');
    }

    extractSpecificHashtags(topic, content) {
        const specificTags = [];
        const text = `${topic.title} ${content}`.toLowerCase();
        
        const tagMap = {
            'gpt': '#GPT',
            'chatgpt': '#ChatGPT',
            'openai': '#OpenAI',
            'anthropic': '#Anthropic',
            'claude': '#Claude',
            'transformer': '#Transformers',
            'pytorch': '#PyTorch',
            'tensorflow': '#TensorFlow',
            'hugging face': '#HuggingFace',
            'nvidia': '#NVIDIA',
            'google': '#GoogleAI',
            'microsoft': '#Microsoft',
            'meta': '#MetaAI',
            'research': '#AIResearch',
            'paper': '#Research',
            'model': '#AIModels',
            'training': '#ModelTraining',
            'inference': '#AIInference',
            'deployment': '#MLOps'
        };

        Object.entries(tagMap).forEach(([keyword, hashtag]) => {
            if (text.includes(keyword)) {
                specificTags.push(hashtag);
            }
        });

        return specificTags;
    }

    generateFallbackPost(topic, style = 'thought-leadership') {
        const templates = {
            'thought-leadership': `
Something about "${topic.title}" has me thinking.

Saw this on ${topic.source} and it connects to patterns I've been watching. The convergence reminds me of Hinton's insights about emergent behaviors - we're hitting an inflection point that most people aren't seeing yet.

The implications for enterprise AI strategy are significant.

What are you seeing in your deployment pipelines that connects to this?
            `,
            'breaking-news': `
Just caught "${topic.title}" making rounds.

Someone forwarded this from ${topic.source} - the kind of development that changes architectural decisions. If you're not tracking this space closely, the competitive gap is widening faster than most realize.

Worth adjusting roadmaps over.

Anyone else reshuffling priorities based on this trend?
            `,
            'educational': `
Had a conversation about "${topic.title}" that clarified some things.

Was discussing this ${topic.source} piece with our engineering team, and it crystallized why we've been seeing certain performance patterns. The underlying mechanics are more straightforward than the hype suggests, but the strategic implications run deeper.

Context changes everything in this space.

How are you explaining these concepts to your non-technical stakeholders?
            `,
            'question-starter': `
Been thinking about "${topic.title}" and curious about others' takes.

Saw this on ${topic.source} and it's raising questions about our current approach. The timing feels significant - like we're at one of those moments where the next 18 months determine who leads the next 5 years.

What signals are you watching that might connect to this?
            `,
            'trend-analysis': `
"${topic.title}" feels like part of a larger pattern emerging.

Spotted this on ${topic.source} and it connects dots I've been tracking. Similar to what Hinton observed about breakthrough moments - the convergence is happening faster than the market realizes, but the strategic advantages compound quickly.

The early movers are getting positioned now.

What adjacencies are you seeing that most people are missing?
            `
        };

        const template = templates[style] || templates['thought-leadership'];
        const content = template.trim();
        
        const relevantHashtags = this.generateHashtags(topic, content);

        return {
            content: content,
            hashtags: relevantHashtags || '#AI #MachineLearning #TechTrends #Innovation',
            style: style,
            topic: topic.title,
            source: topic.source
        };
    }

    getRandomStyle() {
        return this.postStyles[Math.floor(Math.random() * this.postStyles.length)];
    }

    async optimizeForEngagement(post) {
        try {
            const optimizationPrompt = `
Optimize this LinkedIn post for maximum engagement while maintaining professionalism:

Original post:
${post.content}

Current hashtags: ${post.hashtags}

Please:
1. Ensure the first line is a compelling hook
2. Add appropriate emojis (sparingly)
3. Optimize for LinkedIn's algorithm
4. Maintain professional tone
5. Keep under 200 words

Return only the optimized post content.
            `;

            const response = await this.anthropic.messages.create({
                model: "claude-3-haiku-20240307",
                max_tokens: 300,
                temperature: 0.5,
                messages: [
                    {
                        role: "user",
                        content: optimizationPrompt
                    }
                ]
            });

            return {
                ...post,
                content: response.content[0].text.trim()
            };
        } catch (error) {
            logger.error('Post optimization error:', error.message);
            return post;
        }
    }

    async generateMultiplePosts(topics, count = 5) {
        const posts = [];
        
        for (let i = 0; i < Math.min(count, topics.length); i++) {
            const topic = topics[i];
            const style = this.getRandomStyle();
            
            try {
                const post = await this.generatePost(topic, style);
                const optimizedPost = await this.optimizeForEngagement(post);
                posts.push(optimizedPost);
                
                await new Promise(resolve => setTimeout(resolve, 1000));
            } catch (error) {
                logger.error(`Error generating post for topic: ${topic.title}`, error.message);
            }
        }
        
        return posts;
    }
}

module.exports = ContentGenerator;