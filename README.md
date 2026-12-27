# ecoDrive | Vehicle pollution certificates

ecoDrive helps vehicle owners track Pollution Under Control (PUC) certificates, compare emission tests and find testing centres around Hyderabad. Testing staff can upload reports and correct readings. Police accounts can review overdue vehicles in the app.

This is an academic web application. Certificate checks use ecoDrive’s own database. The overdue list is an internal workflow and sends no reports to an external police system.

[Run locally](#run-locally) · [Account access](#account-access) · [Certificate workflow](#certificate-workflow) · [Dashboard and tools](#dashboard-and-tools) · [AI assistant](#ai-assistant) · [Project structure](#project-structure) · [Tests](#tests) · [Deployment](#deployment)

## Run locally

Use Node.js 24 with npm, a MongoDB database (local or Atlas) and a Cloudinary account. The backend checks for Cloudinary credentials at startup, even if you only want to view the dashboard. AI services are optional.

### 1. Install dependencies

Open PowerShell in the project root. The frontend and backend each have their own package lock.

```powershell
npm.cmd ci --prefix backend
npm.cmd ci --prefix frontend
if (-not (Test-Path backend/.env)) {
    Copy-Item backend/.env.example backend/.env
}
```

### 2. Configure the backend

Edit `backend/.env` using [the example file](backend/.env.example) as a guide. Keep real credentials in the backend environment. Git ignores `backend/.env`.

| Setting | What to supply |
| --- | --- |
| `PORT` | Use `5050` to match the development proxy. |
| `MONGODB_URI` | A connection string for your database, such as `mongodb://127.0.0.1:27017/ecodrive` for a local server. |
| `JWT_SECRET` | A long, random, private value for signing login tokens. |
| `RESEND_API_KEY`, `OTP_EMAIL_FROM` | For email codes, supply a [Resend](https://resend.com/docs/api-reference/emails/send-email) API key and an authorised sender address, such as `ecoDrive <security@yourdomain.com>`. |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Credentials from the same Cloudinary account. |
| `GROQ_API_KEY` | Optional server key for Groq. Leave blank to use local answers. |
| `OLLAMA_MODEL` | Keep `off` for direct answers without a model, or specify an installed Ollama model when Groq is disabled. |
| `SERVE_FRONTEND` | Keep `false` during development. Set to `true` to serve the built website from Express. |

### 3. Start both servers

Open two PowerShell terminals in the project root. In the first, start the API with automatic restarts on code changes.

```powershell
npm.cmd run server --prefix backend
```

In the second, start the React development server.

```powershell
npm.cmd run dev --prefix frontend
```

Open the address Vite prints, usually [http://localhost:5173](http://localhost:5173). In development, [http://localhost:5050/](http://localhost:5050/) returns the backend health message.

The frontend calls relative `/api` paths. [Vite](frontend/vite.config.js) forwards those requests to port `5050`. If you change `PORT`, update the proxy target too. No frontend API key or `VITE_API_URL` is required.

## Account access

Visitors can browse the home page, use **PUC centres** and register at `/login`. Registration creates a vehicle owner account. Sign in with an email address, phone number or driving licence number and a password. Testing staff, police and admin roles must be assigned separately by the database operator.

| Account | Available pages |
| --- | --- |
| All signed-in accounts | Dashboard (`/insights/report`), Verify PUC (`/insights/verify`) and Ask ecoDrive (`/insights/assistant`) |
| Vehicle owner (`user`) | My vehicles (`/track`), Test history (`/insights/history`) and Notifications (`/insights/inbox`) |
| Testing staff (`puc_updater`) | Upload (`/upload`) and Upload history (`/insights/audit`) for their own uploads |
| Police (`police`) | Overdue (`/overdue`) and the action to mark a vehicle as caught |
| Administrator (`admin`) | All of these pages, corrections for any upload and management of verified centre listings |

Opening a private URL such as `/track` while signed out redirects to login. After sign-in, the app returns the user to the requested page if their role allows it. The backend checks the session and permissions separately. Login tokens expire after seven days.

### Password recovery and changes

Configure `RESEND_API_KEY` and `OTP_EMAIL_FROM` in `backend/.env` and restart the API. Missing email credentials show an unavailable message. Before enabling recovery for existing accounts, check that the registered email addresses belong to the account holders. Registration does not verify ownership.

- **Forgot password?** on the login page opens `/forgot-password`. Enter the registered email address. The public response keeps registration status private.
- **Account menu → Change password** opens `/change-password` for every signed-in role. The server sends the code to the account’s saved email address.
- Enter the latest six-digit code and the new password twice. Passwords must have at least eight characters and fit within 72 UTF-8 bytes. After success, sign in again on each device.

Each code expires after ten minutes or five guesses. A new code replaces the previous one. Each account can request one email code per minute and up to five in 15 minutes. If a code doesn’t arrive, check the registered email, spam folder and provider delivery status.

## Certificate workflow

1. **Register the vehicle.** In **My vehicles**, the owner adds the registration number, vehicle type, manufacturer, model, fuel type and manufacturing year.
2. **Record the test.** In **Upload**, testing staff enter the registration number, unique certificate number, centre name and code, test date, printed expiry date and emission readings. Attach a PDF, JPG or PNG up to 5 MB. The registration must match exactly one vehicle.
3. **Review the result.** The owner can open the certificate from **My vehicles** and compare readings in **Test history**. MongoDB stores the test details and the link to the file in Cloudinary.
4. **Renew the certificate.** Staff upload a new test. The previous reports remain in the history. The newest test date determines the current certificate, with upload time breaking ties. Uploading an older report does not replace a newer test.

The upload form requires the expiry date printed on the certificate. For API submissions that omit it, the backend calculates six calendar months from the test date, using the last day of the target month if necessary.

### How expiry affects the owner and police views

ecoDrive uses Indian Standard Time (IST) and counts the expiry date as a valid day. The dashboard counts expiring certificates as valid until that day ends.

| Time relative to expiry | What happens in ecoDrive |
| --- | --- |
| No certificate on file | The dashboard counts the vehicle under **No record**. |
| More than 10 days left | **My vehicles** shows a valid certificate. |
| 10 days left through the expiry date | The owner sees **Expiring Soon**. |
| 1 to 10 days after expiry | The dashboard counts the certificate as expired. **My vehicles** shows **Expired — Update Pending**. |
| 11 or more days after expiry | The vehicle appears in **Overdue** unless already marked as caught. |

For example, a certificate expiring on **10 November** remains valid that day. It counts as expired from **11 November** and appears in the police queue on **21 November** if it has not been renewed. The ten-day wait is an app rule and does not extend certificate validity.

Police can search by registration number and confirm **Caught** to remove a vehicle from the queue. The owner sees the updated status. A new upload clears the caught flag only when it becomes the latest test and is still valid.

## Dashboard and tools

### Compliance dashboard

**Dashboard → Overview** counts each vehicle once and groups registrations by vehicle type. The chart shows the percentage with a valid PUC out of all registered vehicles, including those without a certificate. For example, two valid certificates, one expired certificate and one missing record give a 50% valid rate.

Owners see their own vehicles. Testing staff, police and admins see totals across all registrations. Personal pages such as **My vehicles**, **Test history** and **Notifications** stay linked to the signed-in account, including for admins.

### Notifications

The inbox shows the current renewal reminder and reports uploaded or corrected in the last 30 days. Reminder stages begin at 30, 14, 7 and 1 day before expiry, on the expiry date and after expiry. A result links to test history. A renewal reminder links to the centre finder.

The app checks for updates every minute while open and when the window regains focus. Choose **Enable browser alerts** in **Notifications** and allow the browser permission to see optional alerts. Read status and preferences are specific to the account and browser. Certificate reminders do not use email, SMS or background alerts after the app closes.

### Test history

Select a registration under **Dashboard → Test history** to view reports newest first. The charts show carbon monoxide (CO) as a percentage and hydrocarbons (HC) in parts per million (ppm). With two or more tests, each chart shows the change from the previous test to the latest one.

### Verification and corrections

- **Verify PUC** looks up a registration number and certificate number together. A match shows the recorded test details and a status of **Valid**, **Expired** or **Superseded**. Superseded means a newer test exists for the vehicle. This check does not contact a government registry.
- **Upload history** lets testing staff find an upload by certificate number and correct CO or HC readings. A correction requires a reason. The audit entry stores the previous and revised readings, who made the change and when. The original certificate file stays unchanged.
- If another person has edited the record, refresh it before submitting a correction again.

### Nearby PUC centres

Open **PUC centres** at `/insights/centres` without signing in. Search by area, name or code, or allow location access to sort by straight-line distance. The browser calculates distance on the device. **Get directions** opens Google Maps.

The directory includes [seven public Hyderabad listings](frontend/src/centres.js). A public listing alone does not establish current authorisation. Use the **admin-verified** filter to restrict results to entries that ecoDrive admins have checked. Each admin entry requires a source URL and an authorisation end date. Expired or withdrawn entries disappear from the verified directory.

## AI assistant

Open **Ask ecoDrive** after signing in. The backend retrieves information from a short PUC guide and the signed-in account’s records. A phone or laptop only needs a browser.

| Example question | How ecoDrive answers |
| --- | --- |
| “How many vehicles do I have?” | Counts all registrations on the account, including vehicles without a certificate. For three vehicles, it replies “You have 3 vehicles.” |
| “Just the number” | Uses the previous vehicle question and returns `3` in this example. |
| “How many are expired?” | Checks the latest certificate for each vehicle in the selection. |
| “What do CO and HC mean?” | Uses the PUC guide to explain the readings. |

Common lookups run directly on the backend. For other questions, the configuration determines how the assistant responds.

- **Direct answers** are the default in `.env.example`. Leave `GROQ_API_KEY` blank and `OLLAMA_MODEL=off`. No model installation is needed.
- **Groq** uses `openai/gpt-oss-120b` when a server key is present. The backend masks common identifiers in the question and sends the question, public guide and optional topic. It keeps stored profiles, vehicle records and previous messages out of the Groq request. Avoid entering sensitive information in free text. If Groq is unavailable or rate-limited, the app falls back to retrieved facts.
- **Ollama** is optional on the backend machine. Leave the Groq key blank, run Ollama on `127.0.0.1:11434` and set `OLLAMA_MODEL` to an installed model name. The local model receives the question and retrieved facts.

Restart the backend after changing the configuration. See [the assistant and deployment notes](backend/INSIGHTS.md) for more detail.

## Project structure

The React 19 frontend uses Vite, React Router and Tailwind CSS 4. The Node.js backend uses Express 5 and Mongoose. MongoDB stores users, vehicles, certificates with correction history, and admin-managed centres. Multer handles uploads and Cloudinary stores the files.

| Code | Responsibility |
| --- | --- |
| [App.jsx](frontend/src/App.jsx), [navigation.js](frontend/src/navigation.js), [useSession.js](frontend/src/useSession.js) | Page routes, role checks, sign-in redirects and session validation |
| [Pages](frontend/src/pages), [components](frontend/src/components), [ui.js](frontend/src/ui.js) | Screens, shared controls, brand styling and Tailwind classes |
| [insights.js](frontend/src/insights.js) | Dashboard requests and browser notifications |
| [server.js](backend/server.js), [app.js](backend/app.js) | Database connection, API routes, health checks and optional frontend hosting |
| [Models](backend/models), [controllers](backend/controllers), [middleware](backend/middleware) | Account and vehicle data, certificates, authentication and upload handling |
| [routes/insights.js](backend/routes/insights.js), [compliance.js](backend/compliance.js) | Reports, reminders, verification, audit entries and centre records |
| [assistant.js](backend/assistant.js), [vehicleAnswers.js](backend/vehicleAnswers.js), [groq.js](backend/groq.js) | Record retrieval, follow-up questions and model integration |

### API groups

| Base path | Operations |
| --- | --- |
| `/api/auth` | Register, log in, check the current session, request password codes and reset or change a password |
| `/api/vehicles` | Add, list and remove the account’s vehicles |
| `/api/puc` | Upload certificates, list personal reports, review overdue vehicles and mark vehicles as caught |
| `/api/insights` | Fetch reports and alerts, verify certificates, review and correct uploads, ask questions and manage centre listings |

## Tests

Run these checks from the project root after installing both sets of dependencies.

```powershell
npm.cmd run lint --prefix frontend
npm.cmd run build --prefix frontend
node --test frontend/tests/navigation.test.js
node --test backend/tests/assistant.test.js backend/tests/groq.test.js backend/tests/insights.test.js backend/tests/password.test.js
```

The tests cover page permissions, password routes, assistant answers, follow-ups, Groq failures and renewal dates. The isolated API tests are skipped unless `ECO_TEST_MONGOD` points to a local MongoDB server executable. To include them, adjust this example path to match your MongoDB installation and rerun the API tests.

```powershell
$env:ECO_TEST_MONGOD = "C:\Program Files\MongoDB\Server\8.2\bin\mongod.exe"
node --test backend/tests/insights.test.js backend/tests/password.test.js
```

Each integration test starts a temporary MongoDB instance with sample users. Tests simulate email delivery, Groq requests and Cloudinary uploads. They do not need production credentials.

## Deployment

### Vercel frontend and Render backend

The [Vercel rewrites](frontend/vercel.json) forward `/api` to Render and serve React routes such as `/forgot-password`. Keep `SERVE_FRONTEND` unset or false on Render for this setup.

Add `RESEND_API_KEY` and `OTP_EMAIL_FROM` under **Environment** in the Render backend service and deploy the latest code. Keep the key on Render only. For emails to all users, [verify your sending domain](https://resend.com/domains) and use a sender address on that domain. Gmail addresses can receive codes. Resend’s test sender `onboarding@resend.dev` only delivers to the inbox associated with the Resend account.

### Single server

Express can serve the website and API from one address. Keep the `frontend` and `backend` directories together, install dependencies and configure the backend as above. Stop the development API first if it is using the same port.

```powershell
npm.cmd run build --prefix frontend
$env:SERVE_FRONTEND = "true"
npm.cmd start --prefix backend
```

With the example port, open [http://localhost:5050](http://localhost:5050). The health endpoint moves to [`/api/health`](http://localhost:5050/api/health). Express serves `frontend/dist` and handles direct visits to React routes. Rebuild after frontend changes.

For a hosted deployment, set `SERVE_FRONTEND=true` and the backend credentials in the host environment. Serve the site over HTTPS so phones can request location and notification permissions where supported. A separate frontend host must forward `/api` requests to Express. Hosting the frontend files alone will not run the database or API.
