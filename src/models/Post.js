const mongoose = require('mongoose');

const postSchema = new mongoose.Schema({
    timestamp: {
        type: Date,
        default: Date.now
    },
    topic: {
        type: String,
        required: true
    },
    source: {
        type: String,
        required: true
    },
    style: {
        type: String,
        required: true,
        enum: ['thought-leadership', 'breaking-news', 'educational', 'question-starter', 'trend-analysis', 'fallback']
    },
    content: {
        type: String,
        required: true
    },
    hashtags: {
        type: String,
        required: true
    },
    engagementScore: {
        type: Number,
        default: 0
    },
    postedToLinkedIn: {
        type: Boolean,
        default: false
    },
    shareId: {
        type: String
    },
    shareUrl: {
        type: String
    },
    linkedInMetrics: {
        likes: { type: Number, default: 0 },
        comments: { type: Number, default: 0 },
        shares: { type: Number, default: 0 },
        views: { type: Number, default: 0 },
        lastUpdated: { type: Date }
    },
    originalTopicData: {
        title: String,
        url: String,
        score: Number,
        comments: Number,
        created: Date,
        rank: Number
    }
}, {
    timestamps: true
});

// Index for efficient queries
postSchema.index({ timestamp: -1 });
postSchema.index({ postedToLinkedIn: 1 });
postSchema.index({ source: 1 });
postSchema.index({ style: 1 });

module.exports = mongoose.model('Post', postSchema);