import { NextRequest, NextResponse } from 'next/server'
import { investorRelations } from '@/lib/investor-relations'
import { compliance } from '@/lib/compliance'

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const type = searchParams.get('type')

    switch (type) {
      case 'dashboard':
        const dashboard = investorRelations.getInvestorDashboard()
        return NextResponse.json(dashboard)

      case 'monthly_report':
        const report = investorRelations.generateMonthlyReport()
        return NextResponse.json(report)

      case 'ipo_readiness':
        const ipoReport = investorRelations.generateIPOReadinessReport()
        return NextResponse.json(ipoReport)

      case 'compliance':
        const complianceStatus = compliance.getComplianceStatus()
        const complianceReport = compliance.generateComplianceReport()
        return NextResponse.json({
          status: complianceStatus,
          report: complianceReport
        })

      case 'data_processing':
        const dataReport = compliance.generateDataProcessingReport()
        return NextResponse.json(dataReport)

      default:
        return NextResponse.json({ error: 'Invalid type parameter' }, { status: 400 })
    }
  } catch (error) {
    console.error('Investor API error:', error)
    return NextResponse.json({ error: 'Investor API failed' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const { action, ...data } = await request.json()

    switch (action) {
      case 'data_subject_request':
        const { type, userId } = data
        if (!type || !userId) {
          return NextResponse.json({ error: 'Type and userId required' }, { status: 400 })
        }
        
        const request = compliance.handleDataSubjectRequest(type, userId)
        return NextResponse.json(request)

      case 'generate_report':
        const { reportType } = data
        if (!reportType) {
          return NextResponse.json({ error: 'Report type required' }, { status: 400 })
        }
        
        let generatedReport
        switch (reportType) {
          case 'monthly':
            generatedReport = investorRelations.generateMonthlyReport()
            break
          case 'compliance':
            generatedReport = compliance.generateComplianceReport()
            break
          case 'ipo':
            generatedReport = investorRelations.generateIPOReadinessReport()
            break
          default:
            return NextResponse.json({ error: 'Invalid report type' }, { status: 400 })
        }
        
        return NextResponse.json(generatedReport)

      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
    }
  } catch (error) {
    console.error('Investor API error:', error)
    return NextResponse.json({ error: 'Investor API failed' }, { status: 500 })
  }
}