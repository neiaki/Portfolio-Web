#!/usr/bin/env python3
"""E2E smoke suite (browser nyata via Playwright Python).

Menjalankan alur kritis yang tidak terjangkau unit test jsdom:
hydration nyata, navigasi lunak, switcher bahasa artikel yang
terdekopel, palette, dan validasi form kontak.

Prasyarat:
  - Server dev + Go backend berjalan:
      cd backend && go run ./cmd/server
      BACKEND_API_URL=http://localhost:8080 bun run dev
  - Python Playwright + Chromium terpasang:
      pip install playwright && playwright install chromium
  - Override target: BASE_URL=http://localhost:3007 python3 e2e/smoke.py

Keluar dengan kode 1 bila ada pemeriksaan gagal.
"""

import os
import sys

from playwright.sync_api import sync_playwright

BASE = os.environ.get("BASE_URL", "http://localhost:3000").rstrip("/")
FAILURES: list[str] = []


def check(name: str, ok: bool, detail: str = "") -> None:
    status = "PASS" if ok else "FAIL"
    print(f"[{status}] {name}" + (f" — {detail}" if detail and not ok else ""))
    if not ok:
        FAILURES.append(name)


def main() -> int:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1440, "height": 900})
        page_errors: list[str] = []
        page.on("pageerror", lambda e: page_errors.append(str(e)[:160]))

        # 1) Home: hidrasi + section kunci terpasang
        page.goto(f"{BASE}/", wait_until="domcontentloaded", timeout=60_000)
        page.wait_for_timeout(2500)
        check("home h1 terhidrasi", page.query_selector("h1") is not None)
        page.evaluate(
            "[...document.querySelectorAll('h2')].find(h=>/Work Experience/.test(h.textContent))?.scrollIntoView({block:'center'})"
        )
        page.wait_for_timeout(2000)
        check(
            "home sections mount (Experience heading)",
            page.evaluate(
                "[...document.querySelectorAll('h2')].some(h=>/Work Experience/.test(h.textContent))"
            ),
        )

        # 2) Dekopel bahasa artikel: UI Inggris, konten Indonesia via sufiks
        page.goto(
            f"{BASE}/blog/building-this-portfolio",
            wait_until="domcontentloaded",
            timeout=60_000,
        )
        page.wait_for_timeout(2000)
        pill = page.locator("a[href='/blog/building-this-portfolio/id']")
        pill.scroll_into_view_if_needed()
        pill.click(timeout=10_000)
        page.wait_for_timeout(2200)
        h1 = page.evaluate("document.querySelector('h1')?.textContent ?? ''")
        lang = page.evaluate("document.documentElement.lang")
        sidebar_en = page.evaluate(
            "[...document.querySelectorAll('a')].some(a=>a.textContent.trim()==='Project')"
        )
        check("artikel pindah ke sufiks /id", page.url.endswith("/blog/building-this-portfolio/id"), page.url)
        check("konten artikel berbahasa Indonesia", h1.startswith("Membangun Portofolio"), h1[:60])
        check("UI tetap Inggris (html lang + sidebar)", lang == "en" and sidebar_en, f"lang={lang}")

        # 3) Command palette
        page.keyboard.press("Control+k")
        page.wait_for_timeout(1200)
        check(
            "command palette terbuka",
            page.evaluate("document.querySelector('[role=dialog]') != null"),
        )
        page.keyboard.press("Escape")
        page.wait_for_timeout(400)

        # 4) Form kontak: submit kosong tidak terkirim (validasi
        #    required native memblokir; tidak ada pesan sukses)
        page.goto(f"{BASE}/contact", wait_until="domcontentloaded", timeout=60_000)
        page.wait_for_timeout(1800)
        submit = page.query_selector("button[type='submit']")
        if submit:
            submit.click()
            page.wait_for_timeout(1200)
        check(
            "form kontak memblokir submit kosong",
            page.evaluate(
                "!document.body.innerText.toLowerCase().includes('message sent')"
                " && document.querySelector('form') != null"
            ),
        )

        check("tanpa pageerror", len(page_errors) == 0, "; ".join(page_errors[:3]))
        browser.close()

    print(f"\n{len(FAILURES)} kegagalan" if FAILURES else "\nSEMUA SMOKE PASS")
    return 1 if FAILURES else 0


if __name__ == "__main__":
    sys.exit(main())
