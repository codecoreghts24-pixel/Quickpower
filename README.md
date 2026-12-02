# Quickpower

Static Quick Power website hosted on Firebase Hosting, with a Firebase HTTPS function for enquiry email delivery.

## Enquiry email setup

The enquiry form submits to `/api/enquiry`. Firebase Hosting rewrites that same-origin endpoint to the `submitEnquiry` function in `asia-south1`. The function validates fields, uses a honeypot and minimum completion time, limits each IP to five submissions per hour in Firestore, and sends one email to both Quick Power inboxes through Resend.

Before deploying:

1. Sign in to the Google Cloud account with access to this project, enable the [Cloud Firestore API](https://console.cloud.google.com/apis/library/firestore.googleapis.com?project=quick-power-87dea), then create the default database in `asia-south1` (Mumbai):

   ```powershell
   firebase firestore:databases:create "(default)" --location asia-south1 --project quick-power-87dea
   ```

   The database location cannot be changed later. The function uses the `enquiryRateLimits` collection; the deployed rules deny direct client access because the function uses the Admin SDK.
2. Verify `quickpowers.co.in` (or another sender domain) in Resend and create an API key with permission to send from the verified domain.
3. Store the key as a Firebase secret. Firebase prompts for its value without placing it in source code:

   ```powershell
   firebase functions:secrets:set RESEND_API_KEY --project quick-power-87dea
   ```

4. Install function dependencies and deploy. At deployment, provide a verified sender such as `Quick Power Website <info@quickpowers.co.in>` when prompted for `ENQUIRY_FROM_EMAIL`:

   ```powershell
   npm install --prefix functions
   firebase deploy --only firestore:rules,functions:submitEnquiry,hosting --project quick-power-87dea
   ```

The rate-limit records carry an `expiresAt` timestamp. Configure a Firestore TTL policy for the `enquiryRateLimits` collection group on that field to automatically remove expired records.

Run the backend validation tests with:

```powershell
npm test --prefix functions
```
