interface ABTest {
  id: string;
  name: string;
  variants: Variant[];
  status: 'active' | 'paused' | 'completed';
  startDate: Date;
  endDate?: Date;
}

interface Variant {
  id: string;
  name: string;
  traffic: number;
  conversions: number;
  revenue: number;
}

export class ABTestingService {
  private tests: Map<string, ABTest> = new Map();

  createTest(name: string, variants: Omit<Variant, 'conversions' | 'revenue'>[]): string {
    const testId = `test_${Date.now()}`;
    
    const test: ABTest = {
      id: testId,
      name,
      variants: variants.map(v => ({
        ...v,
        conversions: 0,
        revenue: 0
      })),
      status: 'active',
      startDate: new Date()
    };

    this.tests.set(testId, test);
    return testId;
  }

  getVariant(testId: string, userId: string): string {
    const test = this.tests.get(testId);
    if (!test || test.status !== 'active') {
      return 'control';
    }

    // Simple hash-based assignment
    const hash = this.hashUserId(userId);
    const totalTraffic = test.variants.reduce((sum, v) => sum + v.traffic, 0);
    let cumulative = 0;

    for (const variant of test.variants) {
      cumulative += variant.traffic / totalTraffic;
      if (hash < cumulative) {
        return variant.id;
      }
    }

    return test.variants[0].id;
  }

  recordConversion(testId: string, variantId: string, revenue: number = 0): void {
    const test = this.tests.get(testId);
    if (!test) return;

    const variant = test.variants.find(v => v.id === variantId);
    if (variant) {
      variant.conversions++;
      variant.revenue += revenue;
    }
  }

  getResults(testId: string): ABTest | undefined {
    return this.tests.get(testId);
  }

  private hashUserId(userId: string): number {
    let hash = 0;
    for (let i = 0; i < userId.length; i++) {
      hash = ((hash << 5) - hash + userId.charCodeAt(i)) & 0xffffffff;
    }
    return Math.abs(hash) / 0xffffffff;
  }

  calculateSignificance(testId: string): { significant: boolean; confidence: number } {
    const test = this.tests.get(testId);
    if (!test || test.variants.length < 2) {
      return { significant: false, confidence: 0 };
    }

    // Simplified significance calculation
    const [control, variant] = test.variants;
    const controlRate = control.conversions / control.traffic;
    const variantRate = variant.conversions / variant.traffic;
    
    const improvement = (variantRate - controlRate) / controlRate;
    const confidence = Math.min(0.99, Math.abs(improvement) * 100);

    return {
      significant: confidence > 0.95,
      confidence
    };
  }
}

export const abTesting = new ABTestingService();