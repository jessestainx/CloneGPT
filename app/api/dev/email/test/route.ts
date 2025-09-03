import { NextRequest, NextResponse } from 'next/server';
import { getEmailDevTools } from '@/lib/integrations/email/dev-tools';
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

    const { searchParams } = new URL(request.url);
    const scenario = searchParams.get('scenario');

    const devTools = getEmailDevTools();

    if (scenario === 'all') {
      const results = await devTools.runAllTestScenarios();
      return NextResponse.json({
        success: true,
        results,
        summary: {
          total: results.length,
          passed: results.filter(r => r.success).length,
          failed: results.filter(r => !r.success).length,
        },
      });
    } else if (scenario) {
      const result = await devTools.runTestScenario(scenario);
      return NextResponse.json({
        success: true,
        result,
      });
    } else {
      const scenarios = devTools.getTestScenarios();
      return NextResponse.json({
        success: true,
        scenarios,
      });
    }
  } catch (error) {
    console.error('Email test error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    checkDevMode();

    const body = await request.json();
    const { templateId, variables, recipient } = body;

    if (!templateId) {
      return NextResponse.json(
        { error: 'Template ID is required' },
        { status: 400 }
      );
    }

    if (!variables || typeof variables !== 'object') {
      return NextResponse.json(
        { error: 'Variables object is required' },
        { status: 400 }
      );
    }

    const devTools = getEmailDevTools();
    const testResult = await devTools.testTemplate(templateId, variables);

    if (recipient) {
      // Also send a test email if recipient is provided
      try {
        const mockProvider = devTools.getMockProvider();
        const emailResult = await mockProvider.send({
          to: recipient,
          subject: testResult.rendered?.subject || 'Test Email',
          html: testResult.rendered?.html || '',
          text: testResult.rendered?.text || '',
        });

        return NextResponse.json({
          success: true,
          templateTest: testResult,
          emailSent: emailResult,
        });
      } catch (emailError) {
        return NextResponse.json({
          success: true,
          templateTest: testResult,
          emailError: emailError instanceof Error ? emailError.message : 'Unknown email error',
        });
      }
    }

    return NextResponse.json({
      success: true,
      templateTest: testResult,
    });
  } catch (error) {
    console.error('Email template test error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}