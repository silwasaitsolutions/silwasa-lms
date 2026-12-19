'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PERMISSIONS, type MediaItemSummary, type MediaTypeKind } from '@lms/shared';
import {
  Copy,
  FileText,
  Film,
  Grid,
  ImageIcon,
  List,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { AdminShell } from '@/components/layout/AdminShell';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
  addExternalVideoMedia,
  deleteMediaItem,
  fetchAdminMedia,
  replaceMediaFile,
  updateMediaItem,
  uploadMediaFile,
} from '@/services/cms.service';

export default function AdminMediaPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [mediaType, setMediaType] = useState<MediaTypeKind | ''>('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [altTextInput, setAltTextInput] = useState('');
  const [videoTitle, setVideoTitle] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [selectedItem, setSelectedItem] = useState<MediaItemSummary | null>(null);
  const [editName, setEditName] = useState('');
  const [editAlt, setEditAlt] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<MediaItemSummary | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const mediaQuery = useQuery({
    queryKey: ['admin', 'media', page, search, mediaType],
    queryFn: () =>
      fetchAdminMedia({
        page,
        limit: 18,
        search: search || undefined,
        mediaType,
      }),
  });

  const uploadMutation = useMutation({
    mutationFn: ({ file, alt }: { file: File; alt?: string }) => uploadMediaFile(file, alt),
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'File uploaded to Media Library.' });
      setAltTextInput('');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'media'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Upload failed.',
      });
    },
  });

  const videoMutation = useMutation({
    mutationFn: addExternalVideoMedia,
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'External video link added.' });
      setVideoTitle('');
      setVideoUrl('');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'media'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to add external video.',
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: { originalName?: string; altText?: string | null };
    }) => updateMediaItem(id, payload),
    onSuccess: (updated) => {
      setSelectedItem(updated);
      setFeedback({ type: 'success', text: 'Media details updated.' });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'media'] });
    },
  });

  const replaceMutation = useMutation({
    mutationFn: ({ id, file }: { id: string; file: File }) => replaceMediaFile(id, file),
    onSuccess: (updated) => {
      setSelectedItem(updated);
      setFeedback({ type: 'success', text: 'File replaced successfully.' });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'media'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to replace file.',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteMediaItem,
    onSuccess: () => {
      setConfirmDelete(null);
      setSelectedItem(null);
      setFeedback({ type: 'success', text: 'Media file deleted.' });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'media'] });
    },
  });

  return (
    <AdminShell>
      <AuthGuard loginPath="/admin/login" requiredPermissions={[PERMISSIONS.CMS_MEDIA_MANAGE]}>
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Media Library</h1>
              <p className="text-sm text-muted-foreground">
                Upload images, PDFs, videos, or register external video URLs.
              </p>
            </div>
            <div className="flex gap-1.5">
              <Button
                size="sm"
                variant={viewMode === 'grid' ? 'default' : 'outline'}
                onClick={() => setViewMode('grid')}
              >
                <Grid className="h-4 w-4" />
                Grid
              </Button>
              <Button
                size="sm"
                variant={viewMode === 'list' ? 'default' : 'outline'}
                onClick={() => setViewMode('list')}
              >
                <List className="h-4 w-4" />
                List
              </Button>
            </div>
          </div>

          {feedback ? (
            <Alert variant={feedback.type === 'success' ? 'success' : 'destructive'}>
              {feedback.text}
            </Alert>
          ) : null}

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Upload className="h-4 w-4 text-primary" />
                  Upload File (Image, PDF, Video)
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Input
                  placeholder="Optional alt text for images"
                  value={altTextInput}
                  onChange={(e) => setAltTextInput(e.target.value)}
                />
                <Input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif,application/pdf,video/mp4,video/webm"
                  disabled={uploadMutation.isPending}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      uploadMutation.mutate({ file, alt: altTextInput || undefined });
                      e.target.value = '';
                    }
                  }}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Film className="h-4 w-4 text-primary" />
                  Register External Video Link
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    videoMutation.mutate({ title: videoTitle, url: videoUrl });
                  }}
                  className="grid gap-2 sm:grid-cols-3"
                >
                  <Input
                    placeholder="Video Title"
                    value={videoTitle}
                    onChange={(e) => setVideoTitle(e.target.value)}
                    required
                  />
                  <Input
                    placeholder="https://youtube.com/..."
                    value={videoUrl}
                    onChange={(e) => setVideoUrl(e.target.value)}
                    required
                  />
                  <Button type="submit" disabled={videoMutation.isPending}>
                    Add Video
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>

          {confirmDelete ? (
            <Alert variant="destructive">
              <div className="flex items-center justify-between gap-4">
                <p>
                  Permanently delete <strong>{confirmDelete.originalName}</strong>?
                </p>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => deleteMutation.mutate(confirmDelete.id)}
                  >
                    Confirm Delete
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setConfirmDelete(null)}>
                    Cancel
                  </Button>
                </div>
              </div>
            </Alert>
          ) : null}

          <div className="grid gap-6 lg:grid-cols-12">
            <Card className={selectedItem ? 'lg:col-span-8' : 'lg:col-span-12'}>
              <CardHeader>
                <div className="grid gap-3 md:grid-cols-3">
                  <div className="relative md:col-span-2">
                    <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search media by filename or alt text..."
                      className="pl-9"
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setPage(1);
                      }}
                    />
                  </div>
                  <select
                    aria-label="Filter media type"
                    value={mediaType}
                    onChange={(e) => {
                      setMediaType(e.target.value as MediaTypeKind | '');
                      setPage(1);
                    }}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="">All Media Types</option>
                    <option value="IMAGE">Images</option>
                    <option value="PDF">PDFs</option>
                    <option value="VIDEO">Videos</option>
                  </select>
                </div>
              </CardHeader>
              <CardContent>
                {mediaQuery.isLoading ? (
                  <Skeleton className="h-48 w-full" />
                ) : mediaQuery.data && mediaQuery.data.items.length > 0 ? (
                  viewMode === 'grid' ? (
                    <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
                      {mediaQuery.data.items.map((item) => (
                        <div
                          key={item.id}
                          onClick={() => {
                            setSelectedItem(item);
                            setEditName(item.originalName);
                            setEditAlt(item.altText ?? '');
                          }}
                          className="cursor-pointer overflow-hidden rounded-lg border bg-card transition hover:border-primary"
                        >
                          <div className="flex h-36 items-center justify-center bg-muted/40">
                            {item.mediaType === 'IMAGE' ? (
                              <img
                                src={item.publicUrl}
                                alt={item.altText || item.originalName}
                                className="h-full w-full object-cover"
                              />
                            ) : item.mediaType === 'PDF' ? (
                              <FileText className="h-10 w-10 text-primary" />
                            ) : (
                              <Film className="h-10 w-10 text-primary" />
                            )}
                          </div>
                          <div className="p-2.5">
                            <p className="truncate text-sm font-medium">{item.originalName}</p>
                            <div className="mt-1 flex items-center justify-between text-xs text-muted-foreground">
                              <Badge variant="outline">{item.mediaType}</Badge>
                              <span>{Math.round(item.sizeBytes / 1024)} KB</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="divide-y text-sm">
                      {mediaQuery.data.items.map((item) => (
                        <div
                          key={item.id}
                          onClick={() => {
                            setSelectedItem(item);
                            setEditName(item.originalName);
                            setEditAlt(item.altText ?? '');
                          }}
                          className="flex cursor-pointer items-center justify-between py-2.5 hover:bg-muted/30"
                        >
                          <div className="flex items-center gap-3">
                            <ImageIcon className="h-4 w-4 text-primary" />
                            <div>
                              <p className="font-medium">{item.originalName}</p>
                              <p className="text-xs text-muted-foreground">{item.mimeType}</p>
                            </div>
                          </div>
                          <Badge variant="outline">{item.mediaType}</Badge>
                        </div>
                      ))}
                    </div>
                  )
                ) : (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    No media files uploaded yet.
                  </p>
                )}
              </CardContent>
            </Card>

            {selectedItem ? (
              <Card className="lg:col-span-4">
                <CardHeader>
                  <CardTitle className="text-base">File Details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 text-sm">
                  <div className="space-y-1 text-xs text-muted-foreground">
                    <p>MIME: {selectedItem.mimeType}</p>
                    <p>Size: {Math.round(selectedItem.sizeBytes / 1024)} KB</p>
                    <p>Uploaded: {new Date(selectedItem.createdAt).toLocaleString()}</p>
                  </div>

                  <div className="space-y-1.5">
                    <Label>Filename</Label>
                    <Input value={editName} onChange={(e) => setEditName(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Alt Text</Label>
                    <Input value={editAlt} onChange={(e) => setEditAlt(e.target.value)} />
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      onClick={() =>
                        updateMutation.mutate({
                          id: selectedItem.id,
                          payload: { originalName: editName, altText: editAlt || null },
                        })
                      }
                    >
                      Save Details
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        void navigator.clipboard.writeText(selectedItem.publicUrl);
                        setFeedback({ type: 'success', text: 'Media URL copied to clipboard.' });
                      }}
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Copy URL
                    </Button>
                  </div>

                  <div className="space-y-1.5 border-t pt-3">
                    <Label>Replace File</Label>
                    <Input
                      type="file"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) replaceMutation.mutate({ id: selectedItem.id, file });
                      }}
                    />
                  </div>

                  <Button
                    size="sm"
                    variant="destructive"
                    className="w-full"
                    onClick={() => setConfirmDelete(selectedItem)}
                  >
                    <Trash2 className="h-4 w-4" />
                    Delete File
                  </Button>
                </CardContent>
              </Card>
            ) : null}
          </div>
        </div>
      </AuthGuard>
    </AdminShell>
  );
}
