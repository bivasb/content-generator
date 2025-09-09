require('dotenv').config();

const config = {
    // OpenAI Configuration
    openai: {
        apiKey: process.env.OPENAI_API_KEY,
        model: process.env.OPENAI_MODEL || 'gpt-4',
        maxTokens: parseInt(process.env.OPENAI_MAX_TOKENS) || 500,
        temperature: parseFloat(process.env.OPENAI_TEMPERATURE) || 0.7
    },

    // LinkedIn Configuration
    linkedin: {
        accessToken: process.env.LINKEDIN_ACCESS_TOKEN,
        personURN: process.env.LINKEDIN_PERSON_URN,
        email: process.env.LINKEDIN_EMAIL,
        password: process.env.LINKEDIN_PASSWORD
    },

    // News API Configuration
    newsApi: {
        key: process.env.NEWS_API_KEY,
        baseUrl: 'https://newsapi.org/v2'
    },

    // Reddit API Configuration
    reddit: {
        clientId: process.env.REDDIT_CLIENT_ID,
        clientSecret: process.env.REDDIT_CLIENT_SECRET,
        userAgent: 'LinkedIn-AI-Agent/1.0'
    },

    // Posting Configuration
    posting: {
        postsPerDay: parseInt(process.env.POSTS_PER_DAY) || 5,
        postingHours: (process.env.POSTING_HOURS || '9,12,15,18,21').split(',').map(h => parseInt(h)),
        timeZone: process.env.TIMEZONE || 'America/New_York',
        minInterval: parseInt(process.env.MIN_POST_INTERVAL_HOURS) || 2
    },

    // Content Configuration
    content: {
        aiKeywords: (process.env.AI_ML_KEYWORDS || 
            'artificial intelligence,machine learning,deep learning,neural networks,AI research,LLM,generative AI,computer vision,NLP')
            .split(',').map(k => k.trim()),
        maxPostLength: parseInt(process.env.MAX_POST_LENGTH) || 300,
        hashtagLimit: parseInt(process.env.HASHTAG_LIMIT) || 8,
        styles: ['thought-leadership', 'breaking-news', 'educational', 'question-starter', 'trend-analysis']
    },

    // Sources Configuration
    sources: {
        reddit: {
            enabled: process.env.ENABLE_REDDIT !== 'false',
            subreddits: (process.env.REDDIT_SUBREDDITS || 'MachineLearning,artificial,deeplearning,MLQuestions,compsci')
                .split(',').map(s => s.trim()),
            postLimit: parseInt(process.env.REDDIT_POST_LIMIT) || 20
        },
        hackerNews: {
            enabled: process.env.ENABLE_HACKERNEWS !== 'false',
            storyLimit: parseInt(process.env.HN_STORY_LIMIT) || 50
        },
        arxiv: {
            enabled: process.env.ENABLE_ARXIV !== 'false',
            categories: (process.env.ARXIV_CATEGORIES || 'cs.AI,cs.LG,cs.CV,cs.CL').split(',').map(c => c.trim())
        },
        newsApi: {
            enabled: process.env.ENABLE_NEWS_API === 'true',
            sources: process.env.NEWS_SOURCES || 'techcrunch,the-verge,wired',
            language: process.env.NEWS_LANGUAGE || 'en'
        }
    },

    // Logging Configuration
    logging: {
        level: process.env.LOG_LEVEL || 'info',
        file: process.env.LOG_FILE || 'logs/linkedin-agent.log',
        maxFiles: parseInt(process.env.LOG_MAX_FILES) || 5,
        maxSize: process.env.LOG_MAX_SIZE || '10m'
    },

    // Analytics Configuration
    analytics: {
        enabled: process.env.ENABLE_ANALYTICS !== 'false',
        retentionDays: parseInt(process.env.ANALYTICS_RETENTION_DAYS) || 30
    },

    // Development Configuration
    development: {
        isDev: process.env.NODE_ENV === 'development',
        mockPosting: process.env.MOCK_POSTING === 'true',
        testMode: process.env.TEST_MODE === 'true'
    }
};

// Validate required configuration
function validateConfig() {
    const required = [
        'openai.apiKey',
        'linkedin.accessToken',
        'linkedin.personURN'
    ];

    const missing = required.filter(key => {
        const value = key.split('.').reduce((obj, k) => obj?.[k], config);
        return !value;
    });

    if (missing.length > 0) {
        console.error('Missing required configuration:', missing);
        if (!config.development.testMode) {
            process.exit(1);
        }
    }

    // Validate posting hours
    if (config.posting.postingHours.some(h => h < 0 || h > 23)) {
        console.error('Invalid posting hours. Must be between 0-23.');
        process.exit(1);
    }

    // Validate posts per day
    if (config.posting.postsPerDay > config.posting.postingHours.length) {
        console.warn(`Posts per day (${config.posting.postsPerDay}) exceeds posting hours (${config.posting.postingHours.length}). Adjusting...`);
        config.posting.postsPerDay = config.posting.postingHours.length;
    }
}

validateConfig();

module.exports = config;