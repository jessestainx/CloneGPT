import { render, screen, fireEvent } from '@testing-library/react'
import AnalysisCard from '@/components/AnalysisCard'

const mockAnalysis = {
  id: '1',
  url: 'https://example.com',
  title: 'Example App',
  score: 8.5,
  category: 'productivity',
  createdAt: '2024-01-01T00:00:00Z',
  cloneStrategy: {
    name: 'ExampleClone'
  }
}

describe('AnalysisCard Component', () => {
  it('renders analysis information correctly', () => {
    render(<AnalysisCard analysis={mockAnalysis} onClick={() => {}} />)
    
    expect(screen.getByText('Example App')).toBeInTheDocument()
    expect(screen.getByText('8.5/10')).toBeInTheDocument()
    expect(screen.getByText('productivity')).toBeInTheDocument()
    expect(screen.getByText('Clone: ExampleClone')).toBeInTheDocument()
  })

  it('handles click events', () => {
    const handleClick = jest.fn()
    render(<AnalysisCard analysis={mockAnalysis} onClick={handleClick} />)
    
    fireEvent.click(screen.getByText('Example App'))
    expect(handleClick).toHaveBeenCalled()
  })

  it('displays correct score color for high scores', () => {
    render(<AnalysisCard analysis={mockAnalysis} onClick={() => {}} />)
    
    const scoreElement = screen.getByText('8.5/10').parentElement
    expect(scoreElement).toHaveClass('text-green-600')
  })

  it('displays correct score color for medium scores', () => {
    const mediumScoreAnalysis = { ...mockAnalysis, score: 6.5 }
    render(<AnalysisCard analysis={mediumScoreAnalysis} onClick={() => {}} />)
    
    const scoreElement = screen.getByText('6.5/10').parentElement
    expect(scoreElement).toHaveClass('text-yellow-600')
  })

  it('renders without date section for now', () => {
    render(<AnalysisCard analysis={mockAnalysis} onClick={() => {}} />)
    
    // Just verify the component renders the basic elements
    expect(screen.getByText('Example App')).toBeInTheDocument()
    expect(screen.getByText('https://example.com')).toBeInTheDocument()
    expect(screen.getByText('productivity')).toBeInTheDocument()
    expect(screen.getByText('Clone: ExampleClone')).toBeInTheDocument()
  })
})