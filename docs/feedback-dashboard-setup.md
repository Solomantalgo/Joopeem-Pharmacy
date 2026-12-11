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

After signing in to `dashboard.html`, staff use its **Add products** button to open the dedicated `admin-products.html` page. The page verifies the existing dashboard session before showing the form and offers a link back to sign in when access has expired. Staff can add a product name, optional package details (strength, weight, volume, or count), and one to five package photos. Each photo can be labelled Front, Back, Side, Ingredients, or Other. Photos are resized in the browser before upload. The Apps Script endpoint checks the signed-in session, validates the content type and size, saves images into a dedicated Drive folder, and writes product records to a `Products` worksheet in this same spreadsheet.

When staff choose Cosmetics, Sundries, Diagnostics, or Medical Devices, the product is published to the live site catalogue. When staff choose **Recommend a category for me**, the record is saved as pending. Staff assign one of the existing categories in the dashboard review queue before it is publicly listed. Products are not added to the medicine inventory through this tool. Uploads matching an existing catalogue product add photos to that listing when the category matches. Further uploads append photo views to the same record, up to five uploaded views per record. Products already awaiting category review or listed under a different category cannot be overwritten.

The Apps Script project must be authorized to use both the bound spreadsheet and Google Drive. On first upload it creates a folder named `Jopeem Pharmacy Product Photos`; submitted package photos are made viewable to anyone with the link so the public catalogue can display them. Do not upload patient records, prescriptions, or private/customer photos here. Product name and package details are displayed publicly. The public `productsData` action returns published product names, package details, category/group, and image URLs only; pending submissions are excluded.

After copying the updated `integration/google-apps-script-feedback.gs` into the bound Apps Script project, save, authorize the requested Drive access, and deploy a **new version** of the existing Web App. Keep its URL the same. Then publish the updated static website. The static site can continue showing the Markdown catalogue if the public product endpoint is temporarily unavailable; new uploads will appear after both the Web App and site updates are live.

Product uploads use a maximum of five images per product, JPEG/PNG/WebP input, a 1.8 MB prepared-photo limit, and a 12.5 MB request limit. The product card shows one image at a time with accessible previous/next controls and the staff-selected view label.
