# Storage Directory

This directory is used to store generated certificate PDF files.

## Structure

```
storage/
├── certificates/
│   └── [org-id]/
│       └── [batch-id]/
│           └── certificate-[id].pdf
└── uploads/
    └── [temp-files]
```

## Notes

- PDF files are organized by organization and batch
- Files are served statically via `/storage/*` routes
- In production, consider using cloud storage (S3, GCS, etc.)

## Cleanup

Old certificate files can be cleaned up periodically. Consider setting up a cron job or scheduled task.
