# JobGPT MCP Integration Guide

This document describes the architecture, configuration, and workflows for the **6figr JobGPT Model Context Protocol (MCP)** integration in the Cold-Mailing Application.

---

## 1. Architecture Overview

JobGPT functions as an **external job discovery and recruitment data provider** connecting via official Model Context Protocol (MCP) streamable HTTP transport to your Express backend.

```
┌─────────────────────────────────┐
│     JobGPT / 6figr MCP          │
│  Hosted: https://mcp.6figr.com  │
│  Search · Match · Recruiters    │
└────────────────┬────────────────┘
                 │ Streamable HTTP (Auth: Bearer <API_KEY>)
                 ▼
┌─────────────────────────────────┐
│       Express Backend           │
│  @modelcontextprotocol/sdk      │
│  jobgptService · Mapper · Check │
└────────────────┬────────────────┘
                 │ Safe Storage (status: NEW / DRAFT)
                 ▼
┌─────────────────────────────────┐
│       MongoDB Persistence       │
│  Unique index {source, extId}   │
│  Duplicate detection & fit score│
└────────────────┬────────────────┘
                 │ Human Approval Required
                 ▼
┌─────────────────────────────────┐
│     Existing Queue & SMTP       │
│  50 sends/day · 2/company cap   │
│  Active MX verification · DRY_RUN│
└─────────────────────────────────┘
```

---

## 2. Environment Variables

Add these to `.env` in the workspace root or `server/.env`:

| Variable | Default Value | Description |
| :--- | :--- | :--- |
| `JOBGPT_MCP_URL` | `https://mcp.6figr.com/mcp` | Hosted JobGPT MCP server endpoint |
| `JOBGPT_API_KEY` | *(empty)* | Your 6figr API key (`sk_...` or `mcp_...`) |
| `JOBGPT_AUTH_HEADER` | *(optional)* | Custom Authorization header if needed |
| `JOBGPT_ENABLED` | `true` | Toggle integration on/off (`true`/`false`) |

> **Security Rule:** Never expose `JOBGPT_API_KEY` to client-side code, Git commits, or public logs. The key is securely handled strictly by the Node.js backend.

---

## 3. How to Set Up Your Key

1. Log into your [6figr Account](https://6figr.com/account).
2. Navigate to **MCP Integrations**.
3. Generate your API key.
4. Copy the key and paste it into `.env`:
   ```bash
   JOBGPT_API_KEY=mcp_your_actual_key_here
   ```
5. Restart your backend or reload the page:
   ```bash
   npm run server
   ```

---

## 4. Supported MCP Tools

The integration automatically discovers and interfaces with the official JobGPT tools:

| Tool Name | Application Role |
| :--- | :--- |
| `search_jobs` | Search vacancies by role keywords, location, and experience |
| `match_jobs` | Fetch automated matches based on saved candidate preferences |
| `get_job` | Retrieve full job posting details and requirements |
| `get_job_recruiters` | Discover recruiters and hiring managers for the opening |
| `get_job_referrers` | Discover potential employee referrers |
| `import_job_by_url` | Parse and import a vacancy directly from its job listing URL |
| `calculate_match_score` | Evaluate candidate resume against job description |
| `generate_resume_for_job` | Create a role-tailored resume |
| `get_credits` | Query remaining JobGPT account credits |

---

## 5. Safeguards & Lifecycle

To preserve sender deliverability and avoid unwanted applications:

1. **No Auto-Applying:** JobGPT `apply_to_job` is kept separated and disabled by default.
2. **Safe Import Status:** Every imported vacancy enters CRM with:
   - `status: 'NEW'`
   - `applicationStatus: 'NOT_APPLIED'`
   - `emailStatus: 'DRAFT'`
3. **Contact Verification:** Discovered recruiter emails are marked `unverified` and require DNS MX check before queueing.
4. **Deduplication:** Jobs are checked against company name, role title, normalized URL, and `externalJobId`.
5. **Campaign Limits:** The 50 emails/day ceiling and 2 emails/company limit remain strictly enforced.
