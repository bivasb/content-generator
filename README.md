# AI Content Research Agent

**Explore a pipeline for researching AI topics and drafting LinkedIn posts.**

For developers experimenting with content workflows.

## How it works

```mermaid
flowchart TD
    A[Reddit, Hacker News, arXiv] --> B[Topic research]
    B --> C[OpenAI draft and hashtags]
    C --> D{Delivery mode}
    D -->|Preview or fallback| E[Review or CSV export]
    D -->|Configured schedule| F[LinkedIn posting]
    F --> G[Logging and analytics]
```

> Review drafts and platform permissions before enabling posting.

An intelligent agent that automatically researches trending AI/ML topics and creates engaging LinkedIn posts with suggested hashtags. Scheduled posting is configurable.

## Features

- 🔍 **Smart Research**: Scrapes trending topics from Reddit, Hacker News, and ArXiv
- 🧠 **AI Content Generation**: Uses OpenAI GPT-4 to create engaging posts in various styles
- 📊 **Hashtag Optimization**: Automatically generates relevant hashtags for maximum reach
- ⏰ **Smart Scheduling**: Posts 5 times daily at optimal engagement hours
- 📈 **Analytics**: Tracks performance and provides detailed reporting
- 🔧 **Configuration**: Highly customizable settings and posting preferences

## Quick Setup

1. **Clone and Install**
   ```bash
   git clone https://github.com/bivasb/content-generator.git
   cd content-generator
   npm install
   ```

2. **Environment Configuration**
   ```bash
   cp .env.example .env
   # Edit .env with your API keys
   ```

3. **Required API Keys**
   - OpenAI API Key (for content generation)
   - LinkedIn Access Token (for posting)
   - LinkedIn Person URN (your profile ID)

4. **Start with a preview**
   ```bash
   node src/index.js preview 3
   ```
   Enable scheduled posting only after reviewing drafts and setting up your own authorized credentials.

## Configuration

### Environment Variables (.env)

```env
# OpenAI Configuration
OPENAI_API_KEY=your_openai_api_key_here

# LinkedIn Configuration  
LINKEDIN_ACCESS_TOKEN=your_linkedin_access_token
LINKEDIN_PERSON_URN=urn:li:person:your_id

# Posting Schedule
POSTS_PER_DAY=5
POSTING_HOURS=9,12,15,18,21

# Content Preferences
AI_ML_KEYWORDS=artificial intelligence,machine learning,deep learning
```

### Getting LinkedIn Access Token

1. Create a LinkedIn App at [LinkedIn Developers](https://www.linkedin.com/developers/)
2. Add required permissions: `w_member_social`, `r_liteprofile`
3. Generate access token through OAuth 2.0 flow
4. Get your Person URN from LinkedIn API

## Usage

### Running the Agent
```bash
# Start the agent (runs continuously)
npm start

# Development mode (runs test post)
NODE_ENV=development npm start

# Manual commands
node src/index.js post          # Create manual post
node src/index.js preview 3     # Preview upcoming posts  
node src/index.js research      # Manual topic research
node src/index.js status        # Show agent status
node src/index.js csv           # Show CSV statistics and file location
```

### Post Styles

The agent creates posts in various engaging styles:
- **Thought Leadership**: Industry insights and forward-thinking perspectives
- **Breaking News**: Urgent, newsworthy AI developments  
- **Educational**: Simple explanations of complex AI concepts
- **Question Starter**: Discussion-provoking questions
- **Trend Analysis**: Analysis of AI trends and implications

### Content Sources

- **Reddit**: r/MachineLearning, r/artificial, r/deeplearning
- **Hacker News**: Top stories filtered for AI/ML content
- **ArXiv**: Latest AI research papers (cs.AI, cs.LG, cs.CV)
- **Customizable**: Add your own sources via configuration

## Project Structure

```
linkedin-agent/
├── src/
│   ├── config/
│   │   └── config.js          # Application configuration
│   ├── services/
│   │   ├── topicResearcher.js # Web scraping and research
│   │   ├── contentGenerator.js # AI content generation
│   │   ├── linkedinPoster.js  # LinkedIn API integration
│   │   └── scheduler.js       # Posting schedule management
│   ├── utils/
│   │   ├── logger.js          # Logging utilities
│   │   └── helpers.js         # Helper functions
│   └── index.js               # Main application entry
├── logs/                      # Application logs
└── data/                      # Cached data and backups
```

## Scheduling

Default schedule posts at:
- 9:00 AM - Morning engagement
- 12:00 PM - Lunch break browsing  
- 3:00 PM - Afternoon break
- 6:00 PM - End of workday
- 9:00 PM - Evening leisure time

Customize via `POSTING_HOURS` environment variable.

## Safety Features

- **Rate Limiting**: Respects LinkedIn API limits
- **Error Handling**: Graceful failure recovery
- **Content Validation**: Ensures professional, appropriate content
- **Backup Systems**: Automatic data backups
- **CSV Fallback**: When LinkedIn credentials aren't available, posts are saved to CSV
- **Mock Mode**: Test without actually posting

## CSV Export Feature

When LinkedIn API credentials are not configured, the agent automatically saves all generated posts to a CSV file at `data/linkedin_posts.csv`. This includes:

- **Timestamp**: When the post was generated
- **Topic & Source**: The trending topic and where it came from
- **Content**: The full post content
- **Hashtags**: Optimized hashtags
- **Style**: The post style used
- **Status**: Whether it was posted to LinkedIn or CSV only

### Using CSV Posts

```bash
# View CSV statistics
npm run csv

# Check the CSV file location
# Copy posts manually to LinkedIn from: data/linkedin_posts.csv
```

The CSV format makes it easy to:
- Review posts before publishing
- Batch upload to LinkedIn manually
- Maintain a record of all generated content
- Import into other social media tools

## Monitoring

The agent provides comprehensive logging and monitoring:

```bash
# View real-time logs
tail -f logs/combined.log

# Check agent status  
node src/index.js status

# View analytics
node src/index.js analytics
```

## Development

### Mock Mode
```bash
MOCK_POSTING=true npm start
```

### Testing
```bash
# Run test post generation
NODE_ENV=development npm start

# Preview posts without posting
node src/index.js preview 5
```

### Debugging
```bash
LOG_LEVEL=debug npm start
```

## Troubleshooting

### Common Issues

1. **LinkedIn API Errors**
   - Verify access token is valid and not expired
   - Check API permissions are correctly set
   - Ensure Person URN format is correct

2. **Content Generation Failures**
   - Verify OpenAI API key is valid
   - Check API quota/billing status
   - Review content generation logs

3. **Topic Research Issues**
   - Check internet connectivity
   - Verify source websites are accessible
   - Review scraping logs for blocked requests

### Logs Location
- Combined logs: `logs/combined.log`
- Error logs: `logs/error.log`
- Debug mode: Set `LOG_LEVEL=debug`

## Customization

### Adding New Content Sources
1. Extend `TopicResearcher` class
2. Add new scraping method
3. Update source configuration

### Custom Post Styles
1. Add style to `ContentGenerator.postStyles`
2. Create corresponding prompt template
3. Update style selection logic

### Hashtag Optimization
1. Modify `trendingHashtags` array
2. Update `extractSpecificHashtags` method
3. Adjust hashtag scoring algorithm

## API Limits & Costs

### OpenAI API
- ~$0.02 per post generated (GPT-4)
- ~$150/month for 5 posts daily

### LinkedIn API
- 500 posts per day limit
- Free for personal use

## License

MIT License - See LICENSE file for details

## Support

For issues and feature requests, please check the logs first, then create an issue with:
- Error logs
- Environment details
- Steps to reproduce

---

**⚠️ Disclaimer**: This tool is for educational and personal use. Ensure compliance with LinkedIn's terms of service and posting guidelines. Use responsibly and maintain authentic, valuable content.

---

Explore more AI and engineering projects on [Bibhash Biswas's GitHub profile](https://github.com/bivasb).
