# Lesson 7 and Live Classroom

## Architecture

This checkout originally contained Lessons 5 and 6. Their selectors, local student profiles, teacher preview engine, Blockly save format, and simulator remain in the original entry page. Lesson 7 uses a second page and a separate UI and local storage namespace. It shares the existing Blockly definitions, My Blocks compiler, drive physics, robot renderer, and offline build.

The Live Classroom API is a single Node 24 process backed by SQLite. GitHub Pages still hosts the frontend. The browser polls authenticated classroom state every 1.2 seconds. The server owns the room phase, roster seats, editing permissions, workspace revision, quiz clock, release controls, and responses. Joining a seat consumes it atomically on the single server. The same browser can reconnect using its stored random seat token.

Shared edits are debounced and sent as revision-checked Blockly snapshots. Conflicting edits are rejected and kept as a downloadable local draft. Students can load the winning shared revision and re-create the change. This is optimistic concurrency, with no automatic merging of simultaneous edits. The server retains 12 preceding revisions per activity. The simulator runs the identical authoritative program snapshot in all clients. The server computes the run duration and prevents overlapping shared runs. After switching to a prediction, observation, or assessment phase, students receive a frozen snapshot. Prediction blocks running. Observation and assessment replay is browser-local.

Program code and grading work in independent practice without the classroom server. Live Classroom needs a reachable server. A network connection is required to see LEGO-hosted photos and official building instructions. The photos are referenced at the official source, not redistributed in the offline bundle. Independent answer keys and teacher demonstration programs are included in the downloaded JavaScript, so this application is for supervised practice, not a secure exam environment. Individual classroom responses and teacher management operations require server-side authorization.

## Local setup

Use Node 24. Run `npm ci`, `npm run build`, set a strong `CLASSROOM_PASSWORD` in the terminal environment, then run `npm run classroom`. From the same computer, open `http://127.0.0.1:8787/lesson7.html`. Set `HOST=0.0.0.0` to allow network connections and serve through an HTTPS reverse proxy for use outside local testing. Set `CLASSROOM_DB` to a path on a persistent volume. The process must be a single instance.

Open Lesson 7 → Teacher Mode. Sign in with that password. Enter a classroom name and first names, then create a classroom. Duplicate first names are labeled with their roster numbers. Copy the classroom link to students. Put no passwords or student information in GitHub. Use a private teacher-only channel for the login password.

## Deployment

A Node 24 host needs the repository, `npm ci`, `npm run build`, a persistent file for `CLASSROOM_DB`, a server-side `CLASSROOM_PASSWORD`, and an HTTPS URL. Configure the host to run `npm run classroom` with the host-provided `PORT` and `HOST=0.0.0.0`. It can serve the entire production build, including the student join page, without CORS.

To use GitHub Pages for the frontend, set GitHub repository Actions variable `VITE_CLASSROOM_API` to the backend’s HTTPS API root including its trailing slash, such as `https://your-classroom.example/api/`. Set `CLASSROOM_ORIGIN=https://amireness.github.io` on the backend and redeploy Pages. Keep the password and database only on the backend. The repository does not supply a hosted backend or production credentials.

## Privacy and retention

The backend stores first names, random-token hashes, submitted work, workspace revisions, quiz results, and time away. It does not collect email addresses, browsing history, device screenshots, or camera information. Teachers can close or delete a room. Classroom records expire seven days after creation, and a saved roster remains available for reuse until it is replaced. Teacher sessions expire after one day. A deployment is a single-teacher installation. The classroom code controls access to unclaimed roster labels, so it should be shared with the class only. Use the same browser to reconnect to a claimed seat.

The student controls full-screen entry. Focus events are approximate, and an offline device cannot report new events. Leaving the page does not change grades. Official construction links receive a temporary Focus Mode exception.

## Simulator model and LEGO sources

The tool motor is port D as specified in the reference. The virtual blade pushes by contact. It is not assigned an unverified second hardware port. The shaft model uses 360 degrees per second at 100% speed. It can continue rotating while the modeled arm angle is clamped. This is an educational model, with simplified contact, lifting, and release. It does not reproduce real gearing or hardware load. The exact text reference uses the direction sequence requested for this project. LEGO’s lesson confirms the physical test raises the arm; this implementation does not claim to have independently decoded the direction icons in LEGO’s artwork.

- [Official LEGO lesson](https://education.lego.com/en-us/lessons/prime-competition-ready/time-for-an-upgrade/)
- [Official building instructions directory](https://education.lego.com/en-us/product-resources/spike-prime/downloads/building-instructions/)

## Verification

Run `npm test` for compiler, simulation, grading, privacy, revision, and permission tests. A local production build was also tested in Chrome with an authenticated teacher and three isolated student contexts. The browser scenario created a classroom, joined two seats before starting and one after, submitted and revealed a quiz answer, rejected a simultaneous stale edit, synchronized the accepted Blockly revision, ran and reset the shared simulator, replayed privately in an assessment phase, checked teacher-only results, and reconnected a student.

## Render setup for a classroom

**Persistent deployment.** Use `render.yaml` on `main` via **New → Blueprint** in the Render Dashboard. Connect the GitHub repository and review the plan. It creates one Node web service on Starter and one 1 GB persistent disk mounted at `/var/data`. At published rates the baseline is $7 for compute plus $0.25 for the disk per month, before taxes or any account-level charges. Apply it only after accepting that cost.

**Free alternative for a short session.** Use `render-free.yaml` as the Blueprint file path. Alternatively create a **Free** web service from `main`, with build command `npm ci --include=dev && npm run build`, start command `npm run classroom`, health check `/healthz`, and auto-deploy off. Set `NODE_VERSION=24.14.1`, `HOST=0.0.0.0`, and `CLASSROOM_DB=/tmp/classroom.sqlite`. Free Render SQLite is erased on deploy, restart, or idle spin-down. Export results before ending class. A server you already operate with persistent storage is another option with no new Render charges.

For either deployment, supply a unique teacher password in the Render Dashboard as `CLASSROOM_PASSWORD`. Use a password manager and at least 16 randomly generated characters. Never paste the password into the repository, a join URL, or a student message. Render provides `PORT`. Leave `VITE_CLASSROOM_API` and `CLASSROOM_ORIGIN` unset on this same-origin service.

Wait for Render to show a successful deploy and verify `/healthz` returns `ok`. Open `/lesson7.html?mode=teacher` on the service URL, sign in, and create the classroom. Use **Copy join link** in the dashboard. Share that Render link with students. Leave GitHub Pages as the independent practice site. In Teamwork, select a name under **Designated programmer** in the dashboard to grant or transfer editing.

- [Render pricing](https://render.com/pricing)
- [Render persistent disks](https://render.com/docs/disks)
- [Render Free limits](https://render.com/docs/free)
