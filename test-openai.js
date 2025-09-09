#!/usr/bin/env node

require('dotenv').config();
const OpenAI = require('openai');

async function testOpenAI() {
    console.log('🔑 Testing OpenAI API...');
    console.log(`API Key: ${process.env.OPENAI_API_KEY?.substring(0, 10)}...`);
    
    try {
        const openai = new OpenAI({
            apiKey: process.env.OPENAI_API_KEY
        });
        
        console.log('🤖 Making test API call...');
        
        const response = await openai.chat.completions.create({
            model: "gpt-3.5-turbo",
            messages: [
                {
                    role: "system",
                    content: "You are a helpful assistant."
                },
                {
                    role: "user",
                    content: "Say 'Hello, this is a test!'"
                }
            ],
            max_tokens: 50,
            temperature: 0.5
        });

        console.log('✅ Success!');
        console.log('Response:', response.choices[0].message.content);
        
    } catch (error) {
        console.error('❌ Error:', error.message);
        console.error('Error code:', error.code);
        console.error('Error type:', error.type);
        console.error('Error status:', error.status);
        
        if (error.response) {
            console.error('Response data:', error.response.data);
        }
    }
}

testOpenAI();