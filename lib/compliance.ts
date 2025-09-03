interface ComplianceFramework {
  name: string
  region: string
  requirements: string[]
  status: 'compliant' | 'partial' | 'non_compliant'
  lastAudit: string
  nextAudit: string
}

interface DataProcessingRecord {
  id: string
  dataType: string
  purpose: string
  legalBasis: string
  retention: string
  processors: string[]
  transfers: string[]
}

export class ComplianceService {
  private frameworks: ComplianceFramework[] = [
    {
      name: 'GDPR',
      region: 'EU',
      requirements: [
        'Data Protection Officer appointed',
        'Privacy by Design implemented',
        'Consent management system',
        'Data breach notification process',
        'Right to be forgotten capability',
        'Data portability features'
      ],
      status: 'compliant',
      lastAudit: '2024-01-15',
      nextAudit: '2024-07-15'
    },
    {
      name: 'CCPA',
      region: 'California',
      requirements: [
        'Privacy policy disclosure',
        'Consumer rights implementation',
        'Do not sell opt-out',
        'Data deletion capabilities',
        'Third-party disclosure tracking'
      ],
      status: 'compliant',
      lastAudit: '2024-02-01',
      nextAudit: '2024-08-01'
    },
    {
      name: 'SOX',
      region: 'US',
      requirements: [
        'Internal controls documentation',
        'Financial reporting controls',
        'Management assessment',
        'External auditor attestation',
        'Quarterly certifications'
      ],
      status: 'partial',
      lastAudit: '2024-01-01',
      nextAudit: '2024-04-01'
    },
    {
      name: 'ISO 27001',
      region: 'Global',
      requirements: [
        'Information security management system',
        'Risk assessment process',
        'Security controls implementation',
        'Incident response procedures',
        'Business continuity planning'
      ],
      status: 'compliant',
      lastAudit: '2024-03-01',
      nextAudit: '2024-09-01'
    }
  ]

  private dataProcessing: DataProcessingRecord[] = [
    {
      id: 'user_analytics',
      dataType: 'User behavior data',
      purpose: 'Product improvement and analytics',
      legalBasis: 'Legitimate interest',
      retention: '2 years',
      processors: ['Google Analytics', 'Mixpanel'],
      transfers: ['US', 'EU']
    },
    {
      id: 'payment_data',
      dataType: 'Payment information',
      purpose: 'Transaction processing',
      legalBasis: 'Contract performance',
      retention: '7 years',
      processors: ['Stripe'],
      transfers: ['US']
    },
    {
      id: 'user_content',
      dataType: 'Generated code and analyses',
      purpose: 'Service delivery',
      legalBasis: 'Contract performance',
      retention: 'Until account deletion',
      processors: ['OpenAI', 'GitHub'],
      transfers: ['US']
    }
  ]

  getComplianceStatus(): any {
    const total = this.frameworks.length
    const compliant = this.frameworks.filter(f => f.status === 'compliant').length
    const partial = this.frameworks.filter(f => f.status === 'partial').length
    
    return {
      overall_score: Math.round((compliant + partial * 0.5) / total * 100),
      frameworks: this.frameworks,
      summary: {
        total_frameworks: total,
        compliant: compliant,
        partial: partial,
        non_compliant: total - compliant - partial
      },
      next_audits: this.frameworks
        .map(f => ({ name: f.name, date: f.nextAudit }))
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    }
  }

  generateDataProcessingReport(): any {
    return {
      processing_activities: this.dataProcessing,
      legal_bases: this.getLegalBasisSummary(),
      data_transfers: this.getDataTransferSummary(),
      retention_policies: this.getRetentionSummary(),
      processors: this.getProcessorSummary()
    }
  }

  handleDataSubjectRequest(type: 'access' | 'deletion' | 'portability', userId: string): any {
    const timestamp = new Date().toISOString()
    
    switch (type) {
      case 'access':
        return {
          request_id: `access_${Date.now()}`,
          type: 'data_access',
          user_id: userId,
          status: 'processing',
          estimated_completion: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          data_categories: ['profile', 'usage', 'preferences', 'generated_content']
        }
      
      case 'deletion':
        return {
          request_id: `deletion_${Date.now()}`,
          type: 'data_deletion',
          user_id: userId,
          status: 'processing',
          estimated_completion: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
          retention_exceptions: ['financial_records', 'legal_obligations']
        }
      
      case 'portability':
        return {
          request_id: `portability_${Date.now()}`,
          type: 'data_portability',
          user_id: userId,
          status: 'processing',
          estimated_completion: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
          export_format: 'JSON',
          data_included: ['profile', 'analyses', 'generated_code', 'preferences']
        }
    }
  }

  generateComplianceReport(): any {
    return {
      executive_summary: {
        overall_compliance: this.getComplianceStatus().overall_score,
        critical_issues: 0,
        medium_issues: 1,
        low_issues: 3,
        last_updated: new Date().toISOString()
      },
      framework_status: this.frameworks,
      data_processing: this.generateDataProcessingReport(),
      risk_assessment: {
        data_breach_risk: 'Low',
        regulatory_risk: 'Low',
        financial_risk: 'Medium',
        reputational_risk: 'Low'
      },
      action_items: [
        {
          priority: 'High',
          item: 'Complete SOX compliance implementation',
          due_date: '2024-04-01',
          owner: 'CFO'
        },
        {
          priority: 'Medium',
          item: 'Update privacy policy for new features',
          due_date: '2024-03-15',
          owner: 'Legal'
        }
      ]
    }
  }

  private getLegalBasisSummary(): any {
    const bases = this.dataProcessing.reduce((acc, record) => {
      acc[record.legalBasis] = (acc[record.legalBasis] || 0) + 1
      return acc
    }, {} as Record<string, number>)
    
    return bases
  }

  private getDataTransferSummary(): any {
    const transfers = this.dataProcessing.flatMap(record => record.transfers)
    const summary = transfers.reduce((acc, country) => {
      acc[country] = (acc[country] || 0) + 1
      return acc
    }, {} as Record<string, number>)
    
    return summary
  }

  private getRetentionSummary(): any {
    return this.dataProcessing.map(record => ({
      dataType: record.dataType,
      retention: record.retention,
      purpose: record.purpose
    }))
  }

  private getProcessorSummary(): any {
    const processors = this.dataProcessing.flatMap(record => record.processors)
    const unique = Array.from(new Set(processors))
    
    return unique.map(processor => ({
      name: processor,
      dataTypes: this.dataProcessing
        .filter(record => record.processors.includes(processor))
        .map(record => record.dataType)
    }))
  }
}

export const compliance = new ComplianceService()