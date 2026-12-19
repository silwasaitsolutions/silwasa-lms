'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import type { PageSectionBlock } from '@lms/shared';
import { ArrowRight, CheckCircle2, ChevronDown, Send } from 'lucide-react';
import { CourseCard } from '@/components/courses/CourseCard';
import { fetchPublicCourses } from '@/services/courses.service';
import { fetchPublicTestSeries } from '@/services/exams.service';
import { submitContactForm } from '@/services/publicSite.service';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

function getString(config: Record<string, unknown>, key: string, fallback = ''): string {
  const value = config[key];
  return typeof value === 'string' ? value : fallback;
}

function getArray(config: Record<string, unknown>, key: string): Array<Record<string, unknown>> {
  const value = config[key];
  if (!Array.isArray(value)) return [];
  return value.filter(
    (entry): entry is Record<string, unknown> => typeof entry === 'object' && entry !== null,
  );
}

function ContactFormBlock({ section }: { section: PageSectionBlock }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<'idle' | 'submitting' | 'sent' | 'error'>('idle');
  const [errorText, setErrorText] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('submitting');
    setErrorText(null);
    try {
      await submitContactForm({ name, email, subject, message });
      setStatus('sent');
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setStatus('error');
      setErrorText(err instanceof Error ? err.message : 'Unable to send message.');
    }
  };

  return (
    <Card className="mx-auto max-w-2xl">
      <CardHeader>
        <CardTitle>{getString(section.config, 'heading', section.title ?? 'Contact Us')}</CardTitle>
        <CardDescription>
          {getString(section.config, 'description', 'Send us a message and our team will respond shortly.')}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {status === 'sent' ? (
          <Alert variant="success">Your message has been sent. We will reply shortly.</Alert>
        ) : null}
        {status === 'error' && errorText ? <Alert variant="destructive">{errorText}</Alert> : null}
        <form onSubmit={(e) => void handleSubmit(e)} className="mt-3 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor={`contact-name-${section.id}`}>Name</Label>
              <Input
                id={`contact-name-${section.id}`}
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`contact-email-${section.id}`}>Email</Label>
              <Input
                id={`contact-email-${section.id}`}
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`contact-subject-${section.id}`}>Subject</Label>
            <Input
              id={`contact-subject-${section.id}`}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`contact-message-${section.id}`}>Message</Label>
            <textarea
              id={`contact-message-${section.id}`}
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              required
              minLength={10}
              className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          <Button type="submit" disabled={status === 'submitting'}>
            <Send className="h-4 w-4" />
            {status === 'submitting' ? 'Sending...' : 'Send Message'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function FaqBlock({ section }: { section: PageSectionBlock }) {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const heading = getString(section.config, 'heading', section.title ?? 'Frequently Asked Questions');
  const items = getArray(section.config, 'items');

  return (
    <section className="mx-auto max-w-3xl space-y-4">
      <h2 className="text-center text-2xl font-bold tracking-tight sm:text-3xl">{heading}</h2>
      <div className="divide-y rounded-xl border bg-card">
        {items.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div key={`${section.id}-faq-${idx}`} className="p-4">
              <button
                type="button"
                className="flex w-full items-center justify-between gap-4 text-left font-medium text-foreground"
                onClick={() => setOpenIdx(isOpen ? null : idx)}
              >
                <span>{getString(item, 'question', `Question ${idx + 1}`)}</span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                />
              </button>
              {isOpen ? (
                <p className="mt-2 text-sm text-muted-foreground">{getString(item, 'answer')}</p>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function CourseListingsBlock({ section }: { section: PageSectionBlock }) {
  const { data, isLoading } = useQuery({
    queryKey: ['public', 'courses', 'cms-block'],
    queryFn: () => fetchPublicCourses({ page: 1, limit: 6 }),
  });

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {getString(section.config, 'heading', section.title ?? 'Featured Courses')}
          </h2>
          {getString(section.config, 'description') ? (
            <p className="text-sm text-muted-foreground">
              {getString(section.config, 'description')}
            </p>
          ) : null}
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/courses">View All Courses →</Link>
        </Button>
      </div>
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading published courses...</p>
      ) : data && data.courses.length > 0 ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {data.courses.map((course) => (
            <CourseCard key={course.id} course={course} />
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">No published courses available yet.</p>
      )}
    </section>
  );
}

function TestSeriesListingsBlock({ section }: { section: PageSectionBlock }) {
  const { data, isLoading } = useQuery({
    queryKey: ['public', 'test-series', 'cms-block'],
    queryFn: () => fetchPublicTestSeries({ page: 1, limit: 6 }),
  });

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {getString(section.config, 'heading', section.title ?? 'Online Test Series')}
          </h2>
          {getString(section.config, 'description') ? (
            <p className="text-sm text-muted-foreground">
              {getString(section.config, 'description')}
            </p>
          ) : null}
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/test-series">View All Test Series →</Link>
        </Button>
      </div>
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading test series...</p>
      ) : data && data.testSeries.length > 0 ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {data.testSeries.map((ts) => (
            <Card key={ts.id}>
              <CardHeader>
                <Badge variant={ts.pricingType === 'FREE' ? 'success' : 'outline'} className="w-fit">
                  {ts.pricingType === 'FREE' ? 'FREE' : `${ts.currency} ${ts.regularPrice}`}
                </Badge>
                <CardTitle className="pt-1 text-lg">{ts.title}</CardTitle>
                <CardDescription>{ts.totalTests} Tests</CardDescription>
              </CardHeader>
              <CardContent>
                <Button asChild size="sm" className="w-full">
                  <Link href={`/test-series/${ts.slug}`}>Explore Series</Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">No published test series available yet.</p>
      )}
    </section>
  );
}

export function PageBlockRenderer({ sections }: { sections: PageSectionBlock[] }) {
  const enabledSections = sections
    .filter((section) => section.isEnabled)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  return (
    <div className="space-y-14">
      {enabledSections.map((section) => {
        const { config } = section;

        if (section.type === 'hero') {
          const eyebrow = getString(config, 'eyebrow');
          const headline = getString(config, 'headline', section.title ?? 'Welcome');
          const subheadline = getString(config, 'subheadline');
          const primaryLabel = getString(config, 'primaryCtaLabel');
          const primaryUrl = getString(config, 'primaryCtaUrl', '/student/dashboard');
          const secondaryLabel = getString(config, 'secondaryCtaLabel');
          const secondaryUrl = getString(config, 'secondaryCtaUrl', '/login');

          return (
            <section
              key={section.id}
              className="rounded-2xl border bg-gradient-to-br from-primary/10 via-card to-accent/10 px-6 py-14 md:px-12"
            >
              <div className="mx-auto max-w-4xl text-center">
                {eyebrow ? (
                  <Badge variant="secondary" className="mb-4">
                    {eyebrow}
                  </Badge>
                ) : null}
                <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-5xl">
                  {headline}
                </h1>
                {subheadline ? (
                  <p className="mx-auto mt-4 max-w-2xl text-base text-muted-foreground sm:text-lg">
                    {subheadline}
                  </p>
                ) : null}
                <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
                  {primaryLabel ? (
                    <Button asChild size="lg">
                      <Link href={primaryUrl}>
                        {primaryLabel}
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </Button>
                  ) : null}
                  {secondaryLabel ? (
                    <Button asChild variant="outline" size="lg">
                      <Link href={secondaryUrl}>{secondaryLabel}</Link>
                    </Button>
                  ) : null}
                </div>
              </div>
            </section>
          );
        }

        if (section.type === 'heading') {
          return (
            <div key={section.id} className="space-y-2">
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                {getString(config, 'text', section.title ?? 'Heading')}
              </h2>
              {getString(config, 'subtitle') ? (
                <p className="text-muted-foreground">{getString(config, 'subtitle')}</p>
              ) : null}
            </div>
          );
        }

        if (section.type === 'rich_text' || section.type === 'custom_html') {
          const html = getString(config, 'html', getString(config, 'content', ''));
          return (
            <section
              key={section.id}
              className="prose prose-slate max-w-none rounded-xl border bg-card p-6 dark:prose-invert"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        }

        if (section.type === 'image') {
          const src = getString(config, 'url');
          const alt = getString(config, 'alt', section.title ?? 'Image');
          const caption = getString(config, 'caption');
          return (
            <figure key={section.id} className="overflow-hidden rounded-xl border bg-card">
              {src ? (
                <img src={src} alt={alt} className="max-h-[480px] w-full object-cover" />
              ) : (
                <div className="flex h-48 items-center justify-center bg-muted text-sm text-muted-foreground">
                  No image URL configured
                </div>
              )}
              {caption ? (
                <figcaption className="px-4 py-2 text-xs text-muted-foreground">
                  {caption}
                </figcaption>
              ) : null}
            </figure>
          );
        }

        if (section.type === 'gallery') {
          const items = getArray(config, 'items');
          return (
            <section key={section.id} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((item, idx) => (
                <div key={`${section.id}-gal-${idx}`} className="overflow-hidden rounded-xl border bg-card">
                  {getString(item, 'url') ? (
                    <img
                      src={getString(item, 'url')}
                      alt={getString(item, 'alt', `Gallery item ${idx + 1}`)}
                      className="h-52 w-full object-cover"
                    />
                  ) : null}
                </div>
              ))}
            </section>
          );
        }

        if (section.type === 'video') {
          const url = getString(config, 'url');
          return (
            <Card key={section.id}>
              <CardHeader>
                <CardTitle>{section.title ?? 'Featured Video'}</CardTitle>
              </CardHeader>
              <CardContent>
                {url ? (
                  <div className="aspect-video overflow-hidden rounded-lg border bg-black">
                    <iframe
                      src={url}
                      title={section.title ?? 'Embedded video'}
                      className="h-full w-full"
                      allowFullScreen
                    />
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No video URL configured.</p>
                )}
              </CardContent>
            </Card>
          );
        }

        if (section.type === 'buttons') {
          const items = getArray(config, 'items');
          return (
            <div key={section.id} className="flex flex-wrap gap-3">
              {items.map((btn, idx) => (
                <Button
                  key={`${section.id}-btn-${idx}`}
                  asChild
                  variant={getString(btn, 'variant') === 'outline' ? 'outline' : 'default'}
                >
                  <Link href={getString(btn, 'url', '/')}>{getString(btn, 'label', 'Button')}</Link>
                </Button>
              ))}
            </div>
          );
        }

        if (section.type === 'statistics') {
          const items = getArray(config, 'items');
          return (
            <section key={section.id} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {items.map((item, idx) => (
                <Card key={`${section.id}-stat-${idx}`}>
                  <CardHeader className="pb-2">
                    <CardDescription>{getString(item, 'label')}</CardDescription>
                    <CardTitle className="text-xl text-primary">
                      {getString(item, 'value')}
                    </CardTitle>
                  </CardHeader>
                </Card>
              ))}
            </section>
          );
        }

        if (section.type === 'features') {
          const heading = getString(config, 'heading', section.title ?? 'Features');
          const items = getArray(config, 'items');
          return (
            <section key={section.id} className="space-y-6">
              <div className="text-center">
                <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{heading}</h2>
              </div>
              <div className="grid gap-6 md:grid-cols-3">
                {items.map((item, idx) => (
                  <Card key={`${section.id}-feat-${idx}`}>
                    <CardHeader>
                      <CheckCircle2 className="mb-2 h-6 w-6 text-primary" />
                      <CardTitle>{getString(item, 'title')}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm text-muted-foreground">
                        {getString(item, 'description')}
                      </p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </section>
          );
        }

        if (section.type === 'testimonials') {
          const heading = getString(config, 'heading', section.title ?? 'Student Testimonials');
          const items = getArray(config, 'items');
          return (
            <section key={section.id} className="space-y-6">
              <h2 className="text-center text-2xl font-bold tracking-tight sm:text-3xl">{heading}</h2>
              <div className="grid gap-6 md:grid-cols-3">
                {items.map((item, idx) => (
                  <Card key={`${section.id}-test-${idx}`}>
                    <CardContent className="pt-6">
                      <p className="text-sm italic text-muted-foreground">
                        &ldquo;{getString(item, 'quote')}&rdquo;
                      </p>
                      <p className="mt-4 font-semibold text-foreground">{getString(item, 'author')}</p>
                      <p className="text-xs text-muted-foreground">{getString(item, 'role')}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </section>
          );
        }

        if (section.type === 'pricing_tables') {
          const heading = getString(config, 'heading', section.title ?? 'Plans & Pricing');
          const plans = getArray(config, 'plans');
          return (
            <section key={section.id} className="space-y-6">
              <h2 className="text-center text-2xl font-bold tracking-tight sm:text-3xl">{heading}</h2>
              <div className="grid gap-6 md:grid-cols-3">
                {plans.map((plan, idx) => (
                  <Card key={`${section.id}-plan-${idx}`}>
                    <CardHeader>
                      <CardTitle>{getString(plan, 'name')}</CardTitle>
                      <CardDescription>{getString(plan, 'description')}</CardDescription>
                      <p className="pt-2 text-2xl font-bold text-primary">
                        {getString(plan, 'price')}
                      </p>
                    </CardHeader>
                    <CardContent>
                      <Button asChild className="w-full">
                        <Link href={getString(plan, 'ctaUrl', '/register')}>
                          {getString(plan, 'ctaLabel', 'Get Started')}
                        </Link>
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </section>
          );
        }

        if (section.type === 'faq') {
          return <FaqBlock key={section.id} section={section} />;
        }

        if (section.type === 'contact_form') {
          return <ContactFormBlock key={section.id} section={section} />;
        }

        if (section.type === 'course_listings') {
          return <CourseListingsBlock key={section.id} section={section} />;
        }

        if (section.type === 'test_series_listings') {
          return <TestSeriesListingsBlock key={section.id} section={section} />;
        }

        if (section.type === 'cta') {
          const headline = getString(config, 'headline', section.title ?? 'Get Started');
          const description = getString(config, 'description');
          const buttonLabel = getString(config, 'buttonLabel', 'Continue');
          const buttonUrl = getString(config, 'buttonUrl', '/register');

          return (
            <section
              key={section.id}
              className="rounded-2xl bg-secondary px-6 py-12 text-center text-secondary-foreground"
            >
              <h2 className="text-2xl font-bold sm:text-3xl">{headline}</h2>
              {description ? (
                <p className="mx-auto mt-3 max-w-xl text-sm text-secondary-foreground/80 sm:text-base">
                  {description}
                </p>
              ) : null}
              <div className="mt-6">
                <Button asChild size="lg" variant="default">
                  <Link href={buttonUrl}>{buttonLabel}</Link>
                </Button>
              </div>
            </section>
          );
        }

        return null;
      })}
    </div>
  );
}
