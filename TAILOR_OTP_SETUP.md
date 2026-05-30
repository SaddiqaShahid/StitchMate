# Tailor OTP Setup — Fix "No OTP Email Received"

If you're not receiving the OTP email in Gmail, follow these steps in your Supabase project.

---

## 1. Ensure Emails Can Be Delivered

**Supabase default SMTP only sends to authorized emails.** You must do one of:

### Option A: Add your email to the project Team (for testing)

1. Go to [Supabase Dashboard](https://supabase.com/dashboard) → your project
2. Click **Organization settings** (gear icon in sidebar) → **Team**
3. **Invite** your Gmail address as a team member
4. Accept the invite if needed
5. Supabase will now send auth emails to that address

### Option B: Configure Custom SMTP (recommended for production)

1. Go to **Authentication** → **Providers** → **SMTP Settings** (or **Email** settings)
2. Enable **Custom SMTP**
3. For Gmail:
   - Host: `smtp.gmail.com`
   - Port: `587` (or `465` for SSL)
   - Username: your Gmail address
   - Password: **App Password** (not your normal password)
     - Enable 2FA on your Google account
     - Generate an App Password at https://myaccount.google.com/apppasswords
4. Save

See: [Supabase Custom SMTP guide](https://supabase.com/docs/guides/auth/auth-smtp)

---

## 2. Update Magic Link Template to Show 6-Digit OTP

By default, the Magic link template may send a **link** instead of a **6-digit code**. For OTP-style verification:

1. Go to **Authentication** → **Email Templates**
2. Select **Magic Link**
3. Update the **Subject** to e.g. `Your StitchMate verification code`
4. Update the **Body** to include the 8-digit token:

```html
<h2>Verify your email for StitchMate</h2>
<p>Your verification code is:</p>
<p style="font-size:24px; font-weight:bold; letter-spacing:4px;">{{ .Token }}</p>
<p>Enter this 8-digit code in the app. This code expires in 1 hour.</p>
<p>If you didn't request this, you can ignore this email.</p>
```

5. **Save** the template

The variable `{{ .Token }}` is the 8-digit OTP users enter in the app.

---

## 3. Check Auth Logs

If emails still don't arrive:

1. Go to **Authentication** → **Logs**
2. Look for errors when sending the OTP (e.g. "Email address not authorized")

---

## Quick Checklist

- [ ] Gmail added to Supabase Team **or** Custom SMTP configured
- [ ] Magic Link template updated with `{{ .Token }}`
- [ ] Check spam/junk folder
- [ ] Wait 1–2 minutes (delivery can be delayed)
