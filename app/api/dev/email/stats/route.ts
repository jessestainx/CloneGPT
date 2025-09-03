import { NextRequest, NextResponse } from 'next/server';
import { getEmailDevTools } from '@/lib/integrations/email/dev-tools';
import { getEmailAnalyticsService } from '@/lib/integrations/email/analytics';
import { getConfig } from '@/lib/config';

// Only allow in development mode
function checkDevMode() {
  if (getConfig().app.environment !== 'development') {
    throw new Error('Email dev tools are only available in development mode');
  }
}

export async function GET(request: NextRequest) {
  try {
    checkDevMode();

    const devTools = getEmailDevTools();
    const analyticsService = getEmailAnalyticsService();

    // Get development statistics
    const devStats = devTools.getDevStats();
    
    // Get sent emails from mock provider
    const sentEmails = devTools.getSentEmails();
    
    // Get analytics for the last 30 days
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    
    const analyticsReport = await analyticsService.generateReport({
      from: thirtyDaysAgo,
      to: new Date(),
    });

    // Get recent events
    const recentEvents = analyticsService.getAllEvents(20);

    return NextResponse.json({
      success: true,
      stats: {
        development: devStats,
        analytics: {
          overview: analyticsReport.overview,
          byTemplate: analyticsReport.byTemplate,
          topPerformingTemplates: analyticsReport.topPerformingTemplates,
        },
        sentEmails: {
          total: sentEmails.length,
          recent: sentEmails.slice(-10).map(email => ({
            messageId: email.messageId,
            to: email.data.to,
            subject: email.data.subject,
            timestamp: email.timestamp,
          })),
        },
        recentEvents: recentEvents.map(event => ({
          id: event.id,
          type: event.type,
          email: event.email,
          templateId: event.templateId,
          timestamp: event.timestamp,
        })),
      },
    });
  } catch (error) {
    console.error('Email stats error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    checkDevMode();

    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action');

    const devTools = getEmailDevTools();

    switch (action) {
      case 'clear-sent':
        devTools.clearSentEmails();
        return NextResponse.json({ 
          success: true, 
          message: 'Sent emails cleared' 
        });

      case 'clear-previews':
        devTools.clearPreviews();
        return NextResponse.json({ 
          success: true, 
          message: 'Email previews cleared' 
        });

      case 'clear-all':
        devTools.clearSentEmails();
        devTools.clearPreviews();
        return NextResponse.json({ 
          success: true, 
          message: 'All email development data cleared' 
        });

      default:
        return NextResponse.json(
          { error: 'Invalid action. Use: clear-sent, clear-previews, or clear-all' },
          { status: 400 }
        );
    }
  } catch (error) {
    console.error('Email stats clear error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}