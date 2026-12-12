# Northline Build Co.

A responsive construction company website built with HTML, CSS, and vanilla JavaScript, with a Node.js/Express API for customer inquiries and a Groq-powered construction assistant.

## Requirements

- Node.js 20 or newer
- A Groq API key to enable live AI replies

## Run locally

```sh
npm install
```

Copy `.env.example` to `.env`, then set your `MONGODB_URI` and `GROQ_API_KEY`. For MongoDB Atlas, use the connection string from your cluster, create a database user, and allow the deployment's outbound IP address in the Atlas IP access list. If the password contains reserved URI characters, percent-encode them. The app will not start without `MONGODB_URI`. The Groq key stays on the server and is never sent to the browser. `GROQ_MODEL` selects the model and defaults to `openai/gpt-oss-20b`. If no Groq key is configured, the website and contact form remain available and the chat gives a clear setup message.

To enable image uploads, set `IMAGEKIT_PRIVATE_KEY` from your ImageKit dashboard and replace `IMAGE_UPLOAD_TOKEN` with a long, random secret. Keep both values server-side in `.env`; do not put them in browser code.

Start the server:

```sh
npm start
```

Open [http://localhost:3000](http://localhost:3000). For development with automatic Node.js restarts, use `npm run dev`. The health endpoint is `GET /api/health`.

## Project structure

```text
public/
  index.html       Landing page and chat widget
  styles.css       Responsive design and chat styles
  app.js           Navigation, contact form, and chat behavior
routes/
  chat.js          Validated, rate-limited chat endpoint
  contact.js       Validated, rate-limited inquiry endpoint
  images.js        Token-protected ImageKit upload endpoint
services/
  aiService.js      Server-side Groq chat-completions integration
  contactService.js Persist inquiries to JSON Lines
  imageKitService.js Server-side ImageKit integration
server.js          Express application, security headers, static hosting
.env.example       Configuration template
```

## API

- `POST /api/chat` accepts `{ "messages": [{ "role": "user", "content": "..." }] }` and returns `{ "reply": "..." }`. The server validates message history, applies a rate limit, and calls the configured model using a server-side API key.
- `POST /api/contact` accepts `{ "name", "email", "phone", "projectType", "message" }`. Valid inquiries are appended to the file configured by `CONTACTS_FILE` (default: `data/inquiries.jsonl`). Keep this file private and configure an appropriate retention and backup policy before production use.
- `POST /api/images/upload` accepts one multipart image in the `image` field (JPEG, PNG, GIF, or WebP, up to 5 MB) and requires `Authorization: Bearer <IMAGE_UPLOAD_TOKEN>`. Successful uploads return ImageKit's `url`, `fileId`, and image metadata. The endpoint is rate-limited; do not expose the upload token in browser code.

Example upload:

```sh
curl -X POST http://localhost:3000/api/images/upload \
  -H "Authorization: Bearer YOUR_IMAGE_UPLOAD_TOKEN" \
  -F "image=@construction.jpg"
```

The API is same-origin; do not expose secrets in frontend files. For production, terminate TLS at a trusted proxy, set appropriate deployment-level request limits and monitoring, and use managed durable storage for inquiries as needed.

## Images and fonts

The visual design uses remotely hosted Unsplash images and Google Fonts. An internet connection is required for those assets; replace them with licensed, locally hosted assets if desired.

## Tests

```sh
npm test
```
