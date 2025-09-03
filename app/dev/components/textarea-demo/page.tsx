'use client';

import React, { useState } from 'react';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';

export default function TextareaDemo() {
  const [value, setValue] = useState(
    'This is an auto-resizing textarea. Try typing more text or adding line breaks to see it in action!'
  );
  
  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setValue(e.target.value);
  };
  
  const addMoreText = () => {
    setValue(prev => prev + '\n\nLorem ipsum dolor sit amet, consectetur adipiscing elit. Nullam euismod, nisl eget aliquam ultricies, nunc nisl aliquet nunc, quis aliquam nisl nunc quis nisl.');
  };
  
  const clearText = () => {
    setValue('');
  };

  return (
    <div className="container mx-auto py-10">
      <h1 className="text-3xl font-bold mb-6">Auto-resizing Textarea Demo</h1>
      
      <div className="space-y-6">
        <div className="space-y-2">
          <h2 className="text-xl font-semibold">Features:</h2>
          <ul className="list-disc pl-6">
            <li>Automatically adjusts height based on content</li>
            <li>Preserves user input across renders</li>
            <li>Maintains minimum height when empty</li>
            <li>Fully compatible with existing Textarea props</li>
          </ul>
        </div>
        
        <div className="p-4 border rounded-lg bg-muted/20">
          <h2 className="text-xl font-semibold mb-2">Try it out:</h2>
          <Textarea 
            value={value} 
            onChange={handleChange} 
            placeholder="Type something here..." 
            className="mb-4"
          />
          
          <div className="flex gap-4">
            <Button onClick={addMoreText}>Add More Text</Button>
            <Button variant="outline" onClick={clearText}>Clear</Button>
          </div>
        </div>
        
        <div className="p-4 border rounded-lg">
          <h2 className="text-xl font-semibold mb-2">Implementation:</h2>
          <pre className="bg-muted p-4 rounded-md overflow-x-auto">
            <code className="text-sm">
{`import * as React from "react"

import { cn } from "@/lib/utils"

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => {
    const textareaRef = React.useRef<HTMLTextAreaElement | null>(null)

    const handleInput = React.useCallback(() => {
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto'
        textareaRef.current.style.height = \`\${textareaRef.current.scrollHeight}px\`
      }
    }, [])

    React.useEffect(() => {
      if (ref && 'current' in ref && ref.current) {
        ref.current.addEventListener('input', handleInput)
        handleInput() // Initial resize
        return () => ref.current?.removeEventListener('input', handleInput)
      }
    }, [ref, handleInput])

    return (
      <textarea
        className={cn(
          "flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={(el) => {
          textareaRef.current = el
          if (typeof ref === 'function') {
            ref(el)
          } else if (ref) {
            ref.current = el
          }
        }}
        {...props}
      />
    )
  }
)
Textarea.displayName = "Textarea"

export { Textarea }`}
            </code>
          </pre>
        </div>
      </div>
    </div>
  );
}