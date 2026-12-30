"""Build a one-page cover letter PDF from a JSON file (format in references/cover-letter.md).

  python cover_letter.py letter.json [--out-dir tailored] [--no-dashes]

Output: <out-dir>/CoverLetter_<Name>_<Company>_<Role>.pdf
LaTeX engine: Tectonic by default; set LATEX_ENGINE=pdflatex (or a full path) to use another.
"""
import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path


def tex_escape(s: str) -> str:
    for a, b in [("\\", r"\textbackslash{}"), ("&", r"\&"), ("%", r"\%"), ("$", r"\$"), ("#", r"\#"),
                 ("_", r"\_"), ("{", r"\{"), ("}", r"\}"), ("~", r"\textasciitilde{}"), ("^", r"\^{}")]:
        s = s.replace(a, b)
    return s


def slug(s: str) -> str:
    return re.sub(r"[^A-Za-z0-9]+", "_", s).strip("_")[:50].strip("_")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("letter")
    ap.add_argument("--out-dir", default="tailored")
    ap.add_argument("--no-dashes", action="store_true", help="refuse hyphens and dashes in the text")
    a = ap.parse_args()

    d = json.loads(Path(a.letter).read_text(encoding="utf-8"))
    missing = [k for k in ("name", "contact", "date", "company", "role", "paragraphs") if not d.get(k)]
    if missing:
        sys.exit(f"letter.json is missing: {missing}")
    text = " ".join([d["company"], d["role"], *d["paragraphs"]])
    if re.search(r"\{\{[A-Z_]+\}\}", text):
        sys.exit("letter still contains {{PLACEHOLDER}} text")
    if a.no_dashes:
        bad = re.findall(r"\S*[-\u2010-\u2015]\S*", text)
        if bad:
            sys.exit(f"hyphens/dashes not allowed: {bad}")

    body = "\n\n".join(tex_escape(p) for p in d["paragraphs"])
    name, contact = tex_escape(d["name"]), tex_escape(d["contact"]).replace("|", r"\textbar{}")
    city, date = tex_escape(d.get("city", "")), tex_escape(d["date"])
    greeting = tex_escape(d.get("greeting", "Dear Hiring Manager,"))
    closing = tex_escape(d.get("closing", "Sincerely,"))
    role, company = tex_escape(d["role"]), tex_escape(d["company"])
    tex = rf"""\documentclass[11pt]{{article}}
\usepackage[a4paper,margin=2.2cm]{{geometry}}
\usepackage[none]{{hyphenat}}
\usepackage[hidelinks]{{hyperref}}
\setlength{{\parindent}}{{0pt}}
\setlength{{\parskip}}{{9pt}}
\pagestyle{{empty}}
\sloppy
\begin{{document}}
\begin{{flushleft}}
{{\Large\textbf{{{name}}}}}\\
{{\small {contact}}}\\
{city}
\end{{flushleft}}

{date}

{greeting}

\textbf{{Subject: Application for {role}, {company}}}

{body}

{closing}\\
{name}
\end{{document}}
"""
    engine = os.environ.get("LATEX_ENGINE", "tectonic")
    if not shutil.which(engine) and not Path(engine).exists():
        sys.exit(f"LaTeX engine '{engine}' not found; install Tectonic or set LATEX_ENGINE")
    work = Path(tempfile.mkdtemp(prefix="cl_"))
    (work / "cl.tex").write_text(tex, encoding="utf-8")
    cmd = [engine, "-X", "compile", "cl.tex"] if "tectonic" in Path(engine).name.lower() else \
          [engine, "-interaction=nonstopmode", "cl.tex"]
    r = subprocess.run(cmd, cwd=work, capture_output=True, text=True)
    if r.returncode or not (work / "cl.pdf").exists():
        sys.exit("compile failed:\n" + (r.stdout + r.stderr)[-2000:])
    out_dir = Path(a.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    out = out_dir / f"CoverLetter_{slug(d['name'])}_{slug(d['company'])}_{slug(d['role'])}.pdf"
    shutil.copy(work / "cl.pdf", out)
    shutil.rmtree(work, ignore_errors=True)
    print(out)


if __name__ == "__main__":
    main()
