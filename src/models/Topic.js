const mongoose = require('mongoose');

const topicSchema = new mongoose.Schema({
    title: {
        type: String,
        required: true
    },
    source: {
        type: String,
        required: true,
        enum: ['Reddit', 'Hacker News', 'ArXiv', 'News API']
    },
    url: {
        type: String,
        required: true
    },
    score: {
        type: Number,
        default: 0
    },
    comments: {
        type: Number,
        default: 0
    },
    created: {
        type: Date,
        default: Date.now
    },
    discovered: {
        type: Date,
        default: Date.now
    },
    rank: {
        type: Number
    },
    engagementScore: {
        type: Number,
        default: 0
    },
    used: {
        type: Boolean,
        default: false
    },
    usedAt: {
        type: Date
    },
    details: {
        summary: String,
        keyPoints: [String]
    },
    aiKeywordsMatched: [String]
}, {
    timestamps: true
});

// Index for efficient queries
topicSchema.index({ discovered: -1 });
topicSchema.index({ engagementScore: -1 });
topicSchema.index({ used: 1 });
topicSchema.index({ source: 1 });

module.exports = mongoose.model('Topic', topicSchema);