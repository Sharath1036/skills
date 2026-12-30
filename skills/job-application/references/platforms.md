# Platform notes

How common job platforms behave under browser automation. Sites change often: if something here no
longer matches, trust the page and note the difference in the candidate's profile.

## LinkedIn

- Search filters: keywords, location, date posted, experience level, "Easy Apply". The guest (logged-out)
  search ignores some filters; use the signed-in search page to confirm on-site / hybrid / remote.
- **Easy Apply** is a multi-step dialog: contact info, resume, screening questions, review.
  - The resume step lists previously uploaded resumes. Uploading a new file needs the hidden file input;
    some setups only work with resumes already stored in the account. Check which file is selected on
    the review page.
  - An optional cover-letter upload appears on some jobs only.
  - The review page has a "Follow <company>" checkbox, ticked by default.
- "Apply on company website" jobs open the company's ATS: log them with the company link and apply there.
- Easy Apply jobs with a "screening" question about years of a skill reject answers below the stated
  minimum automatically; answer truthfully anyway.

## Indeed and Glassdoor

- Glassdoor's Easy Apply runs through Indeed's flow.
- Indeed reuses the last uploaded resume and sometimes skips straight to review: always check the
  attached resume on the review page and replace it when needed.
- The "supporting documents" or "cover letter" step is optional; documents can't be added after submit.
- Indeed may show a bot check (Cloudflare or CAPTCHA). The agent must not solve it: log `pending`.

## Wellfound (startups)

- One profile resume; each application has a short "why this company" note: write it per job.
- Some jobs block applicants outside a location or time zone.

## Company ATS pages

| ATS | Notes |
|---|---|
| Greenhouse | Single page. Resume upload often parses into fields: re-check them. Custom questions at the end; EEO questions are voluntary. |
| Lever | Single page; "Additional information" box fits a short note. |
| Workday | Needs an account per company (the candidate creates it). Multi-step; "Use my last application" can prefill. |
| Ashby | Single page; sometimes a required free-text question. |
| SmartRecruiters, iCIMS, Taleo, SuccessFactors | Usually need an account; often long. Fill what is possible, log `pending`. |
| Zoho Recruit, Freshteam | Leaving a half-filled form triggers a "Leave site?" dialog: finish or open the next site in a new tab. |
| Google Forms / Typeform / Notion forms | Read every required field first; some ask for things the profile doesn't cover. |

## Regional boards (examples)

- **Naukri (India)**: one profile resume; many jobs open a chatbot with short-answer questions (about 100
  characters). Navigating away mid-chatbot loses the application. A small profile edit each day keeps it
  "updated today" in recruiter searches.
- **Instahyre, Hirist, Cutshort (India)**: one-click apply with the profile resume; Cutshort sends a
  message to the recruiter with each application.
- **Seek (Australia), Reed and Totaljobs (UK), StepStone (Europe), Xing (DACH)**: profile resume plus
  per-job uploads; behaviour similar to Indeed.
- **Government portals** (for example USAJOBS): long forms, often with questionnaires that must match
  the resume exactly; read the whole announcement first.

## Field-specific boards

- Design: Behance and Dribbble job boards (portfolio link matters more than the resume).
- Healthcare: hospital career portals, often Workday or Taleo.
- Academia: university portals, HigherEdJobs, jobs.ac.uk, AcademicJobsOnline (statements and references).
- Startups and remote work: Wellfound, Y Combinator's Work at a Startup, We Work Remotely, Remote OK.
