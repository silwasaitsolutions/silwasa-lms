import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function NotFound() {
  return (
    <main className="flex min-h-[70vh] items-center justify-center px-4 py-16">
      <Card className="w-full max-w-md text-center">
        <CardHeader>
          <p className="text-sm font-semibold text-primary">404</p>
          <CardTitle className="text-2xl">Page not found</CardTitle>
          <CardDescription>
            The page you requested could not be found or may have moved.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap justify-center gap-3">
          <Button asChild>
            <Link href="/">Return Home</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/courses">Browse Courses</Link>
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
