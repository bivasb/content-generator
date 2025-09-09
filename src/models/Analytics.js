const mongoose = require('mongoose');

const analyticsSchema = new mongoose.Schema({
    date: {
        type: Date,
        required: true,
        unique: true
    },
    postsGenerated: {
        type: Number,
        default: 0
    },
    postsPublished: {
        type: Number,
        default: 0
    },
    postsFailed: {
        type: Number,
        default: 0
    },
    topicsResearched: {
        type: Number,
        default: 0
    },
    sourceBreakdown: {
        reddit: { type: Number, default: 0 },
        hackerNews: { type: Number, default: 0 },
        arxiv: { type: Number, default: 0 },
        newsApi: { type: Number, default: 0 }
    },
    styleBreakdown: {
        thoughtLeadership: { type: Number, default: 0 },
        breakingNews: { type: Number, default: 0 },
        educational: { type: Number, default: 0 },
        questionStarter: { type: Number, default: 0 },
        trendAnalysis: { type: Number, default: 0 }
    },
    averageEngagementScore: {
        type: Number,
        default: 0
    },
    totalLinkedInEngagement: {
        likes: { type: Number, default: 0 },
        comments: { type: Number, default: 0 },
        shares: { type: Number, default: 0 },
        views: { type: Number, default: 0 }
    }
}, {
    timestamps: true
});

// Index for efficient queries
analyticsSchema.index({ date: -1 });

module.exports = mongoose.model('Analytics', analyticsSchema);