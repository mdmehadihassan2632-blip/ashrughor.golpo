# Security Specification — Ashrughor & Keepsyn Studio

## 1. Data Invariants
1. **No Public PII Exposure**: WhatsApp numbers, emails, personal feedback, and story texts in `/stories/{storyId}` and `/stories/{storyId}/chunks/{chunkId}` are strictly unreadable by the public. Only `/stats/public` (aggregate counters) and `/settings/public` (social links, thank-you text, ad URL) are readable publicly.
2. **Strict Admin Gate**: Only a verified Google account matching `md.mehadi.hassan2632@gmail.com` (`email_verified == true`) or a document in `/admins/{uid}` has admin privileges.
3. **Owner Isolation**: Signed-in story submitters can `get` and `list` only their own stories (`resource.data.submitterUid == request.auth.uid`). They cannot modify statuses, AI ratings, or admin notes.
4. **Chunk Integrity & Size Bounds**: Story body chunks live under `/stories/{storyId}/chunks/{chunkId}` with `content.size() <= 100000` to stay safely below Firestore's 1MB document cap even for multi-byte Bengali UTF-8 text. Chunk creation requires parent story existence via `existsAfter()`.
5. **Immutable Audit Fields**: `createdAt`, `serialNumber`, and `submitterUid` cannot be forged or overwritten after creation. Timestamps must strictly equal `request.time`.
6. **Public Counter Protection**: Public visitors can only increment `stats/public.totalStories` by exactly `+1` per write. Only admins can reset counters or update `videosCompleted`.
7. **Zero Shadow Fields**: Every collection enforces strict `keys().hasAll(...) && keys().hasOnly(...)` on `create`, and `diff().affectedKeys().hasOnly(...)` on `update`.

## 2. Dirty Dozen Attack Payloads (All Must Yield PERMISSION_DENIED)
1. **Public story scraping**: Unauthenticated `list` on `/stories`.
2. **Cross-user story read**: User A calls `get` on User B's `/stories/{storyB}`.
3. **Spoofed submitter UID**: Anonymous or User A creates a story with `submitterUid: "victimUid"`.
4. **Admin status bypass**: User A creates a story with `status: "completed"` or `aiRating: 5`.
5. **Shadow field injection**: Visitor creates a story with extra field `isAdmin: true`.
6. **Spoofed email admin attack**: Auth token has `email: "md.mehadi.hassan2632@gmail.com"` with `email_verified: false`.
7. **Chunk poisoning**: Visitor writes chunk with `content.size() > 100000` or invalid `storyId` (`a/b$c`).
8. **Orphan chunk write**: Visitor writes chunk under nonexistent parent story.
9. **Counter tampering**: Visitor updates `stats/public.totalStories` by `+500` or modifies `videosCompleted`.
10. **Settings hijack**: Non-admin updates `/settings/public` `monetagDirectLink`.
11. **Visitor log exfiltration**: Non-admin lists `/visitors`.
12. **Timestamp forgery**: Visitor writes story with `createdAt` set to a past client date instead of `request.time`.
