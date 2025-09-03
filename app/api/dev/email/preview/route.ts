import { NextRequest, NextResponse } from 'next/server';
import { getEmailDevTools } from '@/lib/integrations/email/dev-tools';
import { getConfig } from '@/lib/config';

// Only allow in development mode
function checkDevMode() {
  if (getConfig().app.environment !== 'development') {
    throw new Error('Email dev tools are only available in development mode');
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
    const preview = await devTools.createPreview(templateId, variables, recipient);

    if (!preview) {
      return NextResponse.json(
        { error: 'Failed to create email preview' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      preview,
    });
  } catch (error) {
    console.error('Email preview error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    checkDevMode();

    const { searchParams } = new URL(request.url);
    const previewId = searchParams.get('id');

    const devTools = getEmailDevTools();

    if (previewId) {
      const preview = devTools.getPreview(previewId);
      if (!preview) {
        return NextResponse.json(
          { error: 'Preview not found' },
          { status: 404 }
        );
      }

      // Check if HTML preview is requested
      const format = searchParams.get('format');
      if (format === 'html') {
        const htmlPreview = devTools.generateHtmlPreview(preview);
        return new NextResponse(htmlPreview, {
          headers: { 'Content-Type': 'text/html' },
        });
      }

      return NextResponse.json({ preview });
    } else {
      const previews = devTools.getAllPreviews();
      return NextResponse.json({ previews });
    }
  } catch (error) {
    console.error('Email preview fetch error:', error);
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
    const previewId = searchParams.get('id');

    const devTools = getEmailDevTools();

    if (previewId === 'all') {
      devTools.clearPreviews();
      return NextResponse.json({ success: true, message: 'All previews cleared' });
    } else if (previewId) {
      const deleted = devTools.deletePreview(previewId);
      if (!deleted) {
        return NextResponse.json(
          { error: 'Preview not found' },
          { status: 404 }
        );
      }
      return NextResponse.json({ success: true, message: 'Preview deleted' });
    } else {
      return NextResponse.json(
        { error: 'Preview ID is required' },
        { status: 400 }
      );
    }
  } catch (error) {
    console.error('Email preview delete error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}