// Google Trends Mock
export async function getGoogleTrends(keyword: string) {
  // Demo data
  return {
    keyword,
    interest: Math.floor(Math.random() * 100),
    relatedQueries: [`${keyword} alternative`, `${keyword} competitor`, `${keyword} pricing`]
  }
}

// Reddit API Mock
export async function getRedditSentiment(query: string) {
  return {
    query,
    posts: [
      { title: `${query} is too expensive`, score: 45, comments: 23 },
      { title: `Looking for ${query} alternative`, score: 32, comments: 18 }
    ],
    sentiment: 'negative'
  }
}

// Product Hunt Mock
export async function getProductHuntData(appName: string) {
  return {
    name: appName,
    votes: Math.floor(Math.random() * 1000),
    comments: Math.floor(Math.random() * 100),
    makers: Math.floor(Math.random() * 10)
  }
}