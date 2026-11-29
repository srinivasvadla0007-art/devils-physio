# Devils Physio

A responsive, educational physiotherapy website with a classic light visual theme.

## Website

- Home page with exercise search
- Exercise library covering 10 body regions
- Standalone physiotherapy exercises educational guide
- Post-surgery recovery education with procedure-specific discussion points and safety warnings
- Daily mobility checklist
- External video learning resources from hospital and orthopaedic education providers
- About, Contact, Privacy Policy and Terms pages
- AI Physio chat connected to the Cloudflare Worker listed below

## Hosting and AI

- Static website: GitHub Pages
- AI backend: Cloudflare Worker, served from `steep-moon-fbab.srinivasvadla0007.workers.dev`
- Workers AI binding: `AI`
- Model: `@cf/zai-org/glm-4.7-flash`
- Chat endpoint: `POST /api/chat`
- Health endpoint: `GET /health`
- Worker source: `cloudflare-worker.js`

The AI assistant provides general educational information only. It must not diagnose, assess symptoms, prescribe an individual exercise plan or replace a treating clinician. Do not submit identifying information, medical records, photographs or sensitive health details.

Cloudflare's Workers AI Free plan currently includes 10,000 Neurons per day. After the free daily allocation is exhausted, further requests can fail until the allocation resets; additional usage requires a paid plan. Check current Cloudflare pricing before enabling wider public use.

Before broadly promoting the public AI endpoint, configure rate limiting or another suitable abuse-control measure in Cloudflare. The Worker checks the website Origin for browser requests, but an Origin check is not authentication and can be spoofed by non-browser clients.

## Deploy

GitHub Pages deploys the static website from the repository root using the included workflow. Changes to `cloudflare-worker.js` in GitHub do not automatically update the Worker edited in the Cloudflare dashboard: keep the deployed Worker code and this source file in sync.

## Safety

Educational information only. The site is not an appointment-booking system, patient portal, emergency service or substitute for professional evaluation and individualized rehabilitation advice.
