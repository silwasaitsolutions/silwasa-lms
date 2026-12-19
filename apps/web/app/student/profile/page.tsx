'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { HelpCircle, KeyRound, Save, UserCircle } from 'lucide-react';
import { StudentShell } from '@/components/layout/StudentShell';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiClientError } from '@/lib/apiClient';
import { studentPortalService } from '@/services/studentPortal.service';

export default function StudentProfilePage() {
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [classGrade, setClassGrade] = useState('');
  const [academicSession, setAcademicSession] = useState('');
  const [board, setBoard] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [city, setCity] = useState('');
  const [stateVal, setStateVal] = useState('');
  const [displayName, setDisplayName] = useState('');

  const profileQuery = useQuery({
    queryKey: ['student', 'profile'],
    queryFn: studentPortalService.getProfile,
  });

  useEffect(() => {
    const p = profileQuery.data;
    if (!p) return;
    setFullName(p.fullName);
    setPhone(p.phone ?? '');
    setClassGrade(p.studentProfile?.classGrade ?? '');
    setAcademicSession(p.studentProfile?.academicSession ?? '');
    setBoard(p.studentProfile?.board ?? '');
    setSchoolName(p.studentProfile?.schoolName ?? '');
    setCity(p.studentProfile?.city ?? '');
    setStateVal(p.studentProfile?.state ?? '');
    setDisplayName(p.studentProfile?.displayName ?? '');
  }, [profileQuery.data]);

  const saveMutation = useMutation({
    mutationFn: () =>
      studentPortalService.updateProfile({
        fullName,
        phone,
        classGrade,
        academicSession,
        board,
        schoolName,
        city,
        state: stateVal,
        displayName,
      }),
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Your profile has been updated.' });
      void queryClient.invalidateQueries({ queryKey: ['student', 'profile'] });
      void queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof ApiClientError ? err.message : 'Unable to save profile.',
      });
    },
  });

  return (
    <StudentShell>
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">Profile Settings</h1>
            <p className="text-sm text-muted-foreground">
              Manage your personal details, academic track, and leaderboard display name.
            </p>
          </div>
          <div className="flex gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/student/security">
                <KeyRound className="h-4 w-4" />
                Change Password
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/contact">
                <HelpCircle className="h-4 w-4" />
                Help &amp; Support
              </Link>
            </Button>
          </div>
        </div>

        {feedback ? (
          <Alert variant={feedback.type === 'success' ? 'success' : 'destructive'}>
            {feedback.text}
          </Alert>
        ) : null}

        {profileQuery.isLoading ? (
          <Skeleton className="h-80 w-full" />
        ) : (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <UserCircle className="h-5 w-5 text-primary" />
                Account &amp; Academic Details
              </CardTitle>
              <CardDescription>
                Email address ({profileQuery.data?.email}) is verified for account recovery and
                certificates.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="prof-name">Full Name</Label>
                  <Input
                    id="prof-name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="prof-phone">Phone Number</Label>
                  <Input
                    id="prof-phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="9876543210"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="prof-grade">Class / Grade</Label>
                  <Input
                    id="prof-grade"
                    value={classGrade}
                    onChange={(e) => setClassGrade(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="prof-session">Academic Session</Label>
                  <Input
                    id="prof-session"
                    value={academicSession}
                    onChange={(e) => setAcademicSession(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="prof-board">Board / Exam Track</Label>
                  <Input
                    id="prof-board"
                    value={board}
                    onChange={(e) => setBoard(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="prof-school">School / Institution</Label>
                  <Input
                    id="prof-school"
                    value={schoolName}
                    onChange={(e) => setSchoolName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="prof-city">City</Label>
                  <Input
                    id="prof-city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="prof-state">State</Label>
                  <Input
                    id="prof-state"
                    value={stateVal}
                    onChange={(e) => setStateVal(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prof-display">Leaderboard Display Alias (Privacy Option)</Label>
                <Input
                  id="prof-display"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Optional alias shown on public exam leaderboards"
                />
              </div>

              <div className="flex justify-end pt-2">
                <Button
                  type="button"
                  disabled={!fullName.trim() || saveMutation.isPending}
                  onClick={() => saveMutation.mutate()}
                >
                  <Save className="h-4 w-4" />
                  {saveMutation.isPending ? 'Saving...' : 'Save Profile'}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </StudentShell>
  );
}
