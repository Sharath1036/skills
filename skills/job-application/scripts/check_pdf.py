"""Check a resume or cover letter PDF before uploading it.

  python check_pdf.py Resume.pdf --pages 1 --min-bottom 20 --last-line "Languages" --banned "Kubernetes" "TODO"

Fails (exit 1) when:
- the page count differs from --pages (or exceeds --max-pages);
- the last page has less than --min-bottom points of white below the last text (overflow is often
  clipped at the page edge instead of moving to a new page, so the page count alone misses it);
- the --last-line text is not on the last page;
- any --banned phrase appears (case-insensitive): unbuilt projects, tools not to claim, placeholders.
Also flags leftover {{PLACEHOLDER}} text. Needs PyMuPDF: pip install pymupdf
"""
import argparse
import re
import sys

import pymupdf


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("pdf")
    ap.add_argument("--pages", type=int)
    ap.add_argument("--max-pages", type=int)
    ap.add_argument("--min-bottom", type=float, default=20)
    ap.add_argument("--last-line")
    ap.add_argument("--banned", nargs="*", default=[])
    a = ap.parse_args()

    doc = pymupdf.open(a.pdf)
    text = "\n".join(p.get_text() for p in doc)
    last = doc[-1]
    bottom = max((b[3] for b in last.get_text("blocks")), default=0)
    margin = last.rect.height - bottom
    fails = []
    if a.pages and doc.page_count != a.pages:
        fails.append(f"pages: {doc.page_count}, expected {a.pages}")
    if a.max_pages and doc.page_count > a.max_pages:
        fails.append(f"pages: {doc.page_count}, max {a.max_pages}")
    if margin < a.min_bottom:
        fails.append(f"bottom: {margin:.0f}pt of white under the last line (min {a.min_bottom:.0f})")
    if a.last_line and a.last_line.lower() not in last.get_text().lower():
        fails.append(f"last line '{a.last_line}' not on the last page (cut off?)")
    for b in a.banned:
        if b.lower() in text.lower():
            fails.append(f"banned phrase present: '{b}'")
    if re.search(r"\{\{[A-Z_]+\}\}", text):
        fails.append("unfilled {{PLACEHOLDER}} text")
    print(f"{a.pdf} | pages={doc.page_count} | bottom margin={margin:.0f}pt")
    for f in fails:
        print("FAIL", f)
    if not fails:
        print("OK")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(main())
