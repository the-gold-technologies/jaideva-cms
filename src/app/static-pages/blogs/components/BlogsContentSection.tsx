'use client';

import React, { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { SectionHeader } from '@/components/SectionHeader';
import { InputField } from '@/components/InputField';
import { TextAreaField } from '@/components/TextAreaField';
import { SaveButton } from '@/components/SaveButton';

interface BlogsContentData {
  title?: string;
  introText?: string;
}

interface BlogsContentSectionProps {
  initialData?: BlogsContentData;
}

export function BlogsContentSection({ initialData }: BlogsContentSectionProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [introText, setIntroText] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initialData) {
      setTitle(initialData.title || '');
      setIntroText(initialData.introText || '');
    }
  }, [initialData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/blogs', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          section: 'BlogsContent',
          content: { title: title.trim(), introText: introText.trim() },
        }),
      });
      const json = await res.json();
      if (json.success) {
        toast.success('Blogs page heading updated successfully!');
      } else {
        toast.error(json.error || 'Failed to update blogs page heading');
      }
    } catch {
      toast.error('Network error saving blogs page heading');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-3xl shadow-sm border border-gray-100 p-8 flex flex-col gap-4 transition-all">
      <SectionHeader
        title="2. Blogs Page Heading & Intro"
        description="Main heading and intro paragraph shown above the article list on the Blogs page."
        isOpen={isOpen}
        onToggle={() => setIsOpen(!isOpen)}
      />

      <div
        className={`grid transition-all duration-300 ease-in-out ${
          isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
        }`}
      >
        <div className="overflow-hidden">
          <form onSubmit={handleSubmit} className="flex flex-col gap-6 pt-4">
            <InputField
              label="Page Heading"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Technical Insights & Blogs"
            />

            <TextAreaField
              label="Intro Paragraph"
              rows={3}
              value={introText}
              onChange={(e) => setIntroText(e.target.value)}
              placeholder="Short introduction shown under the heading"
            />

            <div className="pt-4 border-t border-gray-100">
              <SaveButton
                loading={loading}
                label="Save Changes"
                className="w-full py-3.5 text-sm font-bold shadow-sm hover:shadow-md"
              />
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
