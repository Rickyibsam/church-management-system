insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values (
  'support-attachments','support-attachments',false,52428800,
  array[
    'audio/webm','audio/ogg','audio/mp4','audio/mpeg','audio/wav','audio/aac',
    'image/jpeg','image/png','image/webp','application/pdf','application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'video/mp4','video/webm'
  ]
)
on conflict(id) do update set
  public=excluded.public,
  file_size_limit=excluded.file_size_limit,
  allowed_mime_types=excluded.allowed_mime_types;
