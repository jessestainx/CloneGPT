import React from 'react';
import { render, fireEvent, screen } from '@testing-library/react';
import { Textarea } from '@/components/ui/textarea';

describe('Textarea Component', () => {
  it('renders correctly', () => {
    render(<Textarea placeholder="Enter text here" />);
    expect(screen.getByPlaceholderText('Enter text here')).toBeInTheDocument();
  });

  it('accepts and displays user input', () => {
    render(<Textarea />);
    const textarea = screen.getByRole('textbox');
    
    fireEvent.change(textarea, { target: { value: 'Hello world' } });
    
    expect(textarea).toHaveValue('Hello world');
  });

  it('applies custom className', () => {
    render(<Textarea className="custom-class" />);
    const textarea = screen.getByRole('textbox');
    
    expect(textarea).toHaveClass('custom-class');
  });

  it('forwards ref correctly', () => {
    const ref = React.createRef<HTMLTextAreaElement>();
    render(<Textarea ref={ref} />);
    
    expect(ref.current).not.toBeNull();
    expect(ref.current?.tagName).toBe('TEXTAREA');
  });

  it('handles multiline content correctly', () => {
    render(<Textarea />);
    const textarea = screen.getByRole('textbox');
    
    // Add multiline content
    const multilineText = 'Line 1\nLine 2\nLine 3\nLine 4\nLine 5';
    fireEvent.change(textarea, { 
      target: { value: multilineText } 
    });
    
    // Check that the content is properly set
    expect(textarea).toHaveValue(multilineText);
    
    // Check that it has the minimum height class
    expect(textarea).toHaveClass('min-h-[80px]');
  });

  it('handles disabled state correctly', () => {
    render(<Textarea disabled />);
    const textarea = screen.getByRole('textbox');
    
    expect(textarea).toBeDisabled();
    expect(textarea).toHaveClass('disabled:cursor-not-allowed');
    expect(textarea).toHaveClass('disabled:opacity-50');
  });
});