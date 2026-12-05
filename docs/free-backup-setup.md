# Free database backup: your setup steps

This keeps accounts and star ratings when the free Render server restarts. About 15 minutes.
Steps checked against Backblaze's help pages on 28 November 2026. Screen names can still differ a little:
stop and ask if one doesn't match.

**Never send me, or anyone, the applicationKey or the encryption key.** Use your own browser, and do not paste
either one into a chat. Take no screenshots of them.

## Part A: create the storage (Backblaze)

1. Open `https://www.backblaze.com/sign-up/cloud-storage-v2`.
2. Enter your email and click **Get Started Free**. No credit card is needed.
3. Open the email from Backblaze and click the link **within 15 minutes, in the same browser**.
4. Set a password. If asked for a data region, pick a **US West** one if offered (nearest to our server).
5. Accept the terms and click **Create Account**.
6. In the left menu, under **B2 Cloud Storage**, click **Buckets**.
   If that menu is missing: open the user menu (top right), **My Settings**, tick **B2 Cloud Storage**, click **OK**.
7. Click **Create a Bucket**.
8. Name it, for example `jourrrney-backup-2026` (add numbers if the name is taken).
9. Choose **Private**, then click **Create a Bucket**.
10. On the bucket's card, copy the **Endpoint**. It looks like `s3.us-west-004.backblazeb2.com`.
11. On the same card, open **Lifecycle Settings**, choose **Keep only the last version**, and save.
12. In the left menu, click **Caps & Alerts**. Switch on email alerts, and note what it shows for downloads
    (see "Things to know").

**Checkpoint:** you have a private bucket, its name and its endpoint.

## Part B: create a key for the server

1. In the left menu, click **Application Keys**.
2. If there is no master key yet, first click **Generate New Master Application Key** and confirm.
   You do not need to copy or use that one.
3. Click **Add a New Application Key**.
4. Name it `jourrrney-server`.
5. Under **Allow Access to Bucket(s)**, pick **only your new bucket**.
6. Choose **Read and Write**. Click **Create New Key**.
7. Save **keyID** and **applicationKey** in your password manager now. The applicationKey is shown only once.

## Part C: make your encryption key

1. On your Mac, open the **Terminal** app.
2. Run this line. It copies a new key to your clipboard without showing it:

```bash
openssl rand -base64 32 | tr -d '\n' | pbcopy
```

3. Paste it into your password manager as **Jourrrney backup encryption key**, and save.

If this key is lost, the backups can never be opened.

## Part D: give the settings to Render

1. Open `https://dashboard.render.com` and click **jourrrney-backend**.
2. Click **Environment**.
3. Add all five, with the names exactly as written. All five or none:

| Name | Value |
|---|---|
| `BACKUP_S3_ENDPOINT` | `https://` followed by your endpoint |
| `BACKUP_S3_BUCKET` | your bucket's name |
| `BACKUP_S3_KEY_ID` | the keyID |
| `BACKUP_S3_SECRET` | the applicationKey |
| `BACKUP_ENCRYPTION_KEY` | the key from Part C |

4. While you are there, add `SUPPORT_EMAIL`: the address for questions and AI reply reports.
   It is **shown publicly** on the privacy page.
5. Click **Save changes**.

Render may restart the server. Like any restart today, this clears the current accounts.

**Checkpoint:** reply **"backup settings added"**. I then update the server and check it. That update also
publishes the new privacy and Terms wording, so I need your **"wording approved"** too.

## After I update the server

Open `https://jourrrney.in/health/database`. It should show, under `backup`:

- `"enabled": true`
- a time next to `"lastBackupAt"`
- `"failing": false`

I'll also restart the server once and confirm that nothing is lost.

## Things to know

- **A few seconds can be lost** if someone signs up or rates exactly while the server is being updated.
- **If the storage can't be read**, the server stays off instead of starting empty. During an update, the old version
  keeps running.
- **Download allowance:** storage (first 10 GB) and uploads are free. Downloads are free up to three times what you
  store each month, then $0.01 per GB. The copy is downloaded at every restart, so our tiny store may pass that
  allowance. The cost would be a fraction of a cent, but Backblaze's pages do not say what happens to an account
  with **no card**. Check **Caps & Alerts** before relying on it. If downloads could be blocked, the fix is to add
  a card, or to move to another storage service.
- **Check once a week** that `"failing"` is still `false` before real users depend on it.
