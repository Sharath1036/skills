# Cover letter format

Build one only when the application has an upload slot for it, or for email applications. A letter
nobody can attach is wasted work.

## Structure (about 250 to 350 words, one page)

```
{{FULL_NAME}}
{{PHONE}} | {{EMAIL}} | {{LINKEDIN}} | {{PORTFOLIO}}
{{CITY}}, {{COUNTRY}}

{{DATE}}

Dear Hiring Manager,            (or the named person, if the post names one)

Subject: Application for {{ROLE}}, {{COMPANY}}

1. Interest in the role and the single strongest reason you fit it.
2. Two or three of the job's must-haves, each matched to a concrete result from the resume
   (a number, a tool, an outcome). Use the job's own words for the skills.
3. Why this company: something specific to it (product, customers, mission, a recent launch),
   not praise that fits any company.
4. Location and work mode line, from the profile.
5. Notice period / earliest start, from the profile.
6. Thanks and an invitation to talk.

Sincerely,
{{FULL_NAME}}
```

## Rules

- Every fact comes from the resume or the profile. No numbers that aren't already there.
- No salary unless the post asks for it.
- No headings or bullet lists; short paragraphs.
- Avoid stock phrases ("I am writing to express my interest", "team player", "passionate about").
- The candidate may have style rules in the profile (for example no dashes); `cover_letter.py --no-dashes`
  enforces that one.
- File name: `CoverLetter_<Name>_<Company>_<Role>.pdf`.

## Building the PDF

```bash
python scripts/cover_letter.py letter.json [--out-dir tailored] [--no-dashes]
```

`letter.json`:

```json
{
  "name": "{{FULL_NAME}}",
  "contact": "{{PHONE}} | {{EMAIL}} | {{LINKEDIN}}",
  "city": "{{CITY}}, {{COUNTRY}}",
  "date": "{{DATE}}",
  "company": "{{COMPANY}}",
  "role": "{{ROLE}}",
  "greeting": "Dear Hiring Manager,",
  "paragraphs": ["...", "...", "..."]
}
```

It needs a LaTeX engine: Tectonic (default) or `latexmk`/`pdflatex` via `LATEX_ENGINE`. Without
LaTeX, write the letter in any editor and export to PDF; the rules above still apply.
