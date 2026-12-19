import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { PageSectionBlock } from '@lms/shared';
import { PageBlockRenderer } from '@/components/blocks/PageBlockRenderer';

const sampleSections: PageSectionBlock[] = [
  {
    id: 'b-heading',
    type: 'heading',
    title: 'Heading Block',
    isEnabled: true,
    displayOrder: 0,
    config: { text: 'Welcome to Apex Academy', subtitle: 'Dynamic CMS Heading' },
  },
  {
    id: 'b-faq',
    type: 'faq',
    title: 'FAQ',
    isEnabled: true,
    displayOrder: 1,
    config: {
      heading: 'Common Questions',
      items: [
        { question: 'How do I verify my account?', answer: 'Click the link in your email.' },
        { question: 'Are mock tests timed?', answer: 'Yes, using a server deadline.' },
      ],
    },
  },
  {
    id: 'b-contact',
    type: 'contact_form',
    title: 'Contact',
    isEnabled: true,
    displayOrder: 2,
    config: { heading: 'Reach Out' },
  },
  {
    id: 'b-disabled',
    type: 'heading',
    title: 'Hidden',
    isEnabled: false,
    displayOrder: 3,
    config: { text: 'Should Not Render' },
  },
];

describe('Phase 3 CMS PageBlockRenderer', () => {
  it('renders enabled blocks, toggles FAQ accordion, and hides disabled sections', () => {
    render(<PageBlockRenderer sections={sampleSections} />);

    expect(screen.getByText('Welcome to Apex Academy')).toBeInTheDocument();
    expect(screen.queryByText('Should Not Render')).not.toBeInTheDocument();

    // FAQ first item open by default, second item opens on click
    expect(screen.getByText('Click the link in your email.')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Are mock tests timed?'));
    expect(screen.getByText('Yes, using a server deadline.')).toBeInTheDocument();

    // Contact form renders
    expect(screen.getByRole('button', { name: /Send Message/i })).toBeInTheDocument();
  });
});
