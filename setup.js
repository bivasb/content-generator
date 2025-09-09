#!/usr/bin/env node

const fs = require('fs').promises;
const path = require('path');

async function setup() {
    console.log('🚀 Setting up LinkedIn AI Agent...\n');
    
    try {
        // Check if .env exists
        const envPath = path.join(__dirname, '.env');
        try {
            await fs.access(envPath);
            console.log('✅ .env file already exists');
        } catch {
            // Copy .env.example to .env
            const examplePath = path.join(__dirname, '.env.example');
            await fs.copyFile(examplePath, envPath);
            console.log('✅ Created .env file from .env.example');
        }
        
        // Create necessary directories
        const dirs = ['logs', 'data', 'backups'];
        for (const dir of dirs) {
            const dirPath = path.join(__dirname, dir);
            try {
                await fs.access(dirPath);
                console.log(`✅ Directory ${dir}/ already exists`);
            } catch {
                await fs.mkdir(dirPath, { recursive: true });
                console.log(`✅ Created directory ${dir}/`);
            }
        }
        
        console.log('\n🎯 Setup complete! Next steps:');
        console.log('1. Edit .env file with your API keys:');
        console.log('   - OPENAI_API_KEY (required)');
        console.log('   - LINKEDIN_ACCESS_TOKEN (optional for testing)');
        console.log('   - LINKEDIN_PERSON_URN (optional for testing)');
        console.log('\n2. Install dependencies:');
        console.log('   npm install');
        console.log('\n3. Start the agent:');
        console.log('   npm start');
        console.log('\n📚 See README.md for detailed instructions');
        
    } catch (error) {
        console.error('❌ Setup failed:', error.message);
        process.exit(1);
    }
}

if (require.main === module) {
    setup();
}

module.exports = setup;