export const ANALYSIS_PROMPT = `
You are an expert business analyst following Samuel Rondot's methodology for finding $35k/month SaaS opportunities.

Analyze this app and provide a comprehensive clone opportunity assessment:

URL: {url}
Title: {title}
Description: {description}
Features: {features}
Pricing: {pricing}
Content: {content}

Provide analysis in this exact JSON format:
{
  "score": number (0-10, where 10 is exceptional opportunity),
  "category": "specific category like 'scheduling', 'design', 'productivity'",
  "painPoints": [
    "Specific user frustrations from reviews/content",
    "Pricing complaints",
    "Feature complexity issues",
    "Setup/onboarding problems"
  ],
  "opportunities": [
    "1% improvements that matter",
    "Underserved market segments", 
    "Pricing disruption opportunities",
    "Feature simplification wins"
  ],
  "cloneStrategy": {
    "name": "Catchy clone name ending in simple suffix",
    "positioning": "Clear 1-sentence positioning vs original",
    "pricing": "Specific pricing strategy with numbers",
    "differentiation": "Key 1% improvement that matters"
  },
  "marketSize": "Realistic market size estimate with reasoning",
  "complexity": number (1-10, technical difficulty),
  "timeToMarket": "Realistic timeline like '6-8 weeks' or '3-4 months'",
  "financialProjections": {
    "developmentCost": "Realistic cost like '$15k-25k'",
    "monthlyRevenue": "Conservative projection like '$8k-15k MRR'", 
    "breakEven": "Timeline like '4-6 months'",
    "roi": "Percentage like '300-500%'"
  },
  "techStack": {
    "frontend": "Best framework for this complexity",
    "backend": "Appropriate backend choice",
    "database": "Right database for scale",
    "deployment": "Deployment platform"
  }
}

Focus on:
1. Real pain points from actual user perspective
2. Samuel Rondot's 1% improvements philosophy  
3. Realistic financial projections based on market
4. Technical feasibility for solo/small team
5. Genuine market opportunity size
6. Specific, actionable recommendations

Be honest about low-opportunity apps (score 0-4) and explain why.
`

export const CODE_GENERATION_PROMPT = `
Generate production-ready MVP code for: {cloneName}

Requirements:
- {techStack}
- Core features: {opportunities}
- Target users: {positioning}
- Simple, clean, scalable architecture
- Include authentication, payments, and deployment config

Generate these files with complete, working code:
1. package.json with all dependencies
2. Main landing page component
3. Dashboard/app interface
4. API routes for core functionality
5. Database schema/models
6. Authentication setup
7. Payment integration (Stripe)
8. Deployment configuration
9. README with setup instructions

Return as JSON:
{
  "files": [
    {
      "path": "package.json",
      "content": "complete file content",
      "type": "config"
    }
  ],
  "instructions": "Step-by-step setup guide"
}

Make it production-ready, not just a demo.
`