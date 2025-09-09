#!/usr/bin/env node

require('dotenv').config();
const database = require('./src/services/database');
const TopicResearcher = require('./src/services/topicResearcher');
const ContentGenerator = require('./src/services/contentGenerator');
const LinkedInPoster = require('./src/services/linkedinPoster');

async function testPost() {
    console.log('🧪 Testing post generation and saving...');
    
    try {
        // Connect to database
        console.log('📦 Connecting to MongoDB...');
        await database.connect();
        
        // Get a topic
        console.log('🔍 Getting topics...');
        const researcher = new TopicResearcher();
        const topics = await researcher.getTrendingTopics();
        
        if (topics.length === 0) {
            console.log('❌ No topics found');
            return;
        }
        
        const topic = topics[0];
        console.log(`📝 Using topic: "${topic.title}" from ${topic.source}`);
        
        // Generate content
        console.log('🤖 Generating content...');
        const generator = new ContentGenerator();
        const post = await generator.generatePost(topic);
        
        console.log('✅ Generated post:');
        console.log('─'.repeat(50));
        console.log(post.content);
        console.log('');
        console.log(post.hashtags);
        console.log('─'.repeat(50));
        
        // Save to database
        console.log('💾 Saving to database...');
        const savedPost = await database.savePost(post);
        console.log(`✅ Post saved with ID: ${savedPost._id}`);
        
        // Also save via LinkedIn poster (which should save to both DB and CSV)
        console.log('📤 Testing LinkedIn poster save...');
        const poster = new LinkedInPoster();
        const result = await poster.postToLinkedIn(post);
        console.log('✅ LinkedIn poster result:', result.success ? 'Success' : 'Failed');
        
        // Check database stats
        console.log('📊 Checking database stats...');
        const stats = await database.getPostStats();
        console.log('Database stats:', stats);
        
        await database.disconnect();
        console.log('🎉 Test completed!');
        
    } catch (error) {
        console.error('❌ Test failed:', error.message);
        console.error('Stack:', error.stack);
    }
}

testPost();