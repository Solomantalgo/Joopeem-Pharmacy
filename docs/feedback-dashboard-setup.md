# Customer feedback and private dashboard setup

## Google Sheet

Use a Google Sheet connected to the Apps Script project. Create a worksheet/tab named **Feedback** with this header row:

Timestamp | Rating | Feedback Type | Branch | Comment | Source

The script creates the tab and headers if they are missing.

## Apps Script deployment

1. Open the Google Sheet and choose **Extensions -> Apps Script**.
2. Copy the code from `integration/google-apps-script-feedback.gs`.
3. Confirm the script is bound to the Feedback spreadsheet.
4. In **Project Settings -> Script Properties**, add:
   - Property: `DASHBOARD_PASSWORD`
   - Value: the private password chosen for William
5. Deploy as a **Web app** and choose the access permission required for public customer feedback submissions.
6. Copy the deployed Web App URL and set it as `FEEDBACK_ENDPOINT` in `app.js` and `DASHBOARD_ENDPOINT` in `dashboard.js`.
7. Publish the updated website.

After changing Apps Script, deploy a new version of the Web App. Customer feedback continues to use POST without an action; dashboard requests use POST actions `login`, `feedbackData`, and `logout`.

## Private dashboard

Open `dashboard.html` directly when needed. It is intentionally not linked from the customer navigation.

The login password is never stored in the website. Successful login returns a temporary server-side session token. The browser keeps only that token in sessionStorage under `jopeem-dashboard-session`. Sessions expire after about 60 minutes, and Logout invalidates the token server-side when possible.

Dashboard responses include summary metrics, rating/type/branch breakdowns, and the newest feedback rows. Feedback comments are rendered as text, not HTML.

## Staff product uploads

After signing in to `dashboard.html`, staff use its **Add products** button to open `admin-products.html`. The page verifies the existing dashboard session before showing the form. Staff can add a product name, optional package details, and one to five package photos labelled Front, Back, Side, Ingredients, or Other. Photos are resized to JPEG in the browser, then sent to the site's authenticated `/api/upload-product-images` function. That function checks the staff session and commits photos under `assets/images/products/uploads/` in the site repository. GitHub's Vercel integration publishes those files with the next deployment. Apps Script receives only the resulting same-site image paths and writes the product details to the `Products` worksheet. It does not receive image bytes or use Google Drive.

When staff choose Cosmetics, Sundries, Diagnostics, or Medical Devices, the product is published to the live site catalogue. When staff choose **Recommend a category for me**, the record is saved as pending. Staff assign one of the existing categories in the dashboard review queue before it is publicly listed. Products are not added to the medicine inventory through this tool. Uploads matching an existing catalogue product add photos to that listing when the category matches. Further uploads append photo views to the same record, up to five uploaded views per record. Products already awaiting category review or listed under a different category cannot be overwritten.

Set `JOOPEEM_GITHUB_CONTENTS_TOKEN` as a server-side Vercel environment variable. Use a fine-grained GitHub token scoped to the `Solomantalgo/Joopeem-Pharmacy` repository with **Contents: Read and write** permission. Never place this token in browser code or commit it to Git. The upload function must be present in the Vercel deployment and the repository must be configured for automatic deployment from `main`. Do not upload patient records, prescriptions, or private/customer photos. Product name, package details and photos become public after publication. The public `productsData` action excludes pending category recommendations.

After copying the updated `integration/google-apps-script-feedback.gs` into the bound Apps Script project, save and deploy a **new version** of the existing Web App. Keep its URL the same. Configure the Vercel token and publish the updated site. The site can continue showing the Markdown catalogue if the public product endpoint is temporarily unavailable. A successful submission may appear before the new photo deployment finishes; the staff page makes this delay clear. If saving metadata fails after photos were committed, the page retains the photo receipt and retries the metadata step without creating duplicate image commits.

Product uploads use a maximum of five images per product, JPEG/PNG/WebP input, and a 560 KB prepared JPEG limit per photo. This keeps all five photos within Vercel's default 4.5 MB request limit. The product card shows one image at a time with accessible previous/next controls and the staff-selected view label.
