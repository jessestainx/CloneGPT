// lib/auto-deployment.ts

import { Octokit } from '@octokit/rest';
import { logger } from './logger';

/**
 * Creates a GitHub repository and pushes initial content.
 * @param repoName - The name of the repository to create.
 * @returns The URL of the created GitHub repository.
 */
export async function createGitHubRepo(repoName: string): Promise<string> {
  const githubToken = process.env.GITHUB_TOKEN;
  if (!githubToken) {
    throw new Error('GITHUB_TOKEN is not set in environment variables.');
  }

  const octokit = new Octokit({ auth: githubToken });
  const owner = 'clone-gpt-user'; // This should ideally be configurable or derived from user context

  logger.info(`Attempting to create GitHub repository: ${owner}/${repoName}`);

  try {
    const repo = await octokit.repos.createForAuthenticatedUser({
      name: repoName,
      private: false, // Or true, based on desired behavior
      auto_init: true, // Initializes with a README
    });

    logger.info(`GitHub repository created: ${repo.data.html_url}`);
    return repo.data.html_url;
  } catch (error) {
    logger.error('Failed to create GitHub repository:', error);
    throw new Error(`Failed to create GitHub repository: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * Triggers a Vercel deployment for a given GitHub repository.
 * This assumes the Vercel project is already linked to the GitHub repository.
 * @param repoUrl - The URL of the GitHub repository (e.g., 'https://github.com/user/repo').
 * @returns The URL of the Vercel deployment.
 */
export async function autoDeployment(repoUrl: string, deploymentConfig: any): Promise<string> {
  logger.info('Starting auto-deployment process', { repoUrl, deploymentConfig });
  return deployToVercel(repoUrl);
}

export async function deployToVercel(repoUrl: string): Promise<string> {
  const vercelToken = process.env.VERCEL_TOKEN;
  if (!vercelToken) {
    throw new Error('VERCEL_TOKEN is not set in environment variables.');
  }

  // Extract owner and repo name from the GitHub URL
  const parts = repoUrl.split('/');
  const owner = parts[parts.length - 2];
  const repoName = parts[parts.length - 1].replace('.git', '');

  // This is a simplified approach. In a real scenario, you might need to:
  // 1. Ensure the Vercel project exists and is linked to the GitHub repo.
  // 2. Get the Vercel project ID or name.
  // 3. Trigger a new deployment for that project.

  // For demonstration, we'll assume a project name derived from the repo name
  // and trigger a deployment via the Vercel API.
  // This might require the Vercel CLI to have been used to link the project initially.

  logger.info(`Attempting to trigger Vercel deployment for ${owner}/${repoName}`);

  try {
    // This endpoint triggers a new deployment for a project linked to a Git repository.
    // You might need to adjust the URL based on your Vercel project setup (e.g., project ID).
    // For simplicity, we're using a generic build hook URL pattern.
    // A more robust solution would involve fetching project details first.
    const vercelDeployHookUrl = `https://api.vercel.com/v13/deployments`;

    const response = await fetch(vercelDeployHookUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${vercelToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: repoName, // Vercel project name
        gitSource: {
          type: 'github',
          repo: `${owner}/${repoName}`,
          // This assumes the Vercel project is already connected to this GitHub repo.
          // If not, you'd need to create/link the project first.
        },
        // You might need to specify a build command, framework, etc.
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      logger.error('Vercel deployment failed:', data);
      throw new Error(`Vercel deployment failed: ${data.error?.message || JSON.stringify(data)}`);
    }

    logger.info(`Vercel deployment triggered. URL: ${data.url}`);
    return data.url; // This is the deployment URL
  } catch (error) {
    logger.error('Failed to trigger Vercel deployment:', error);
    throw new Error(`Failed to trigger Vercel deployment: ${error instanceof Error ? error.message : String(error)}`);
  }
}
