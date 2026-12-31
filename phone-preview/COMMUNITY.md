# Mealday Community

The Community feature is backed by MongoDB and Cloudinary. It includes user profiles, follow/unfollow, posts, likes, comments, saved posts, notifications, reports, blocking, moderation and cursor-based feed pagination.

## Render environment

Keep the Cloudinary secret on the server only:

- `CLOUDINARY_CLOUD_NAME`
- `CLOUDINARY_API_KEY`
- `CLOUDINARY_API_SECRET`

Set `MEALDAY_COMMUNITY_ADMIN_EMAILS` to a comma-separated list of Mealday account email addresses that should have moderator access. Example:

```text
MEALDAY_COMMUNITY_ADMIN_EMAILS=moderator@example.com
```

The address must match the email used to sign in to Mealday. Do not put the Cloudinary API secret in browser code or share it in chat.

## Media uploads

The server signs upload parameters for a per-user folder:
`mealday/community/<user-id>`.
The browser uploads directly to Cloudinary; the API secret never leaves the server. Images are limited by the UI to 10 MB and videos to 50 MB. Post creation validates the Cloudinary host, resource type and owner folder. Text-only posts do not require a Cloudinary upload.

## MongoDB collections

- `community_posts`: post metadata and moderation state.
- `community_profiles`: public username, display name, bio and avatar URL.
- `community_follows`: unique follower/following pairs.
- `community_likes`: unique post/user likes.
- `community_comments`: comments indexed by post and time.
- `community_saves`: unique user/post bookmarks.
- `community_notifications`: follow, like and comment notifications.
- `community_reports`: moderation reports.
- `community_blocks`: user blocks.

## Moderation

Moderators can open **Moderation** to hide a reported post or dismiss a report, and **Hidden posts** to restore a hidden post. Users can report posts and block accounts. Hidden posts are excluded from the public feed and profile post lists.

## Tests

Run the server unit tests with:

```bash
npm run test:phone
```

The repository's GitHub Actions workflow runs the disposable MongoDB integration suite and browser regression suite on pushes to `main`.
