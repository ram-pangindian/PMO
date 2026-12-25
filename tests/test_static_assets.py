from pathlib import Path

from fastapi.testclient import TestClient

REPO_ROOT = Path(__file__).resolve().parents[1]
STATIC_DIR = REPO_ROOT / "static"


def _to_static_url(file_path: Path) -> str:
    rel = file_path.relative_to(STATIC_DIR).as_posix()
    return f"/static/{rel}"


def test_all_css_assets_served_with_valid_syntax_and_headers(client: TestClient):
    css_files = sorted((STATIC_DIR / "styles").rglob("*.css"))
    assert css_files, "Expected at least one CSS file under static/styles/"

    for css_file in css_files:
        url = _to_static_url(css_file)
        res = client.get(url)
        assert res.status_code == 200, f"Failed to serve {url}"
        assert "text/css" in res.headers.get("content-type", ""), f"Bad MIME for {url}"
        assert "no-cache" in res.headers.get("cache-control", ""), f"Missing no-cache for {url}"

        text = css_file.read_text(encoding="utf-8")
        assert text.count("{") == text.count("}"), f"Unbalanced braces in {url}"
        assert text.count("/*") == text.count("*/"), f"Unbalanced comments in {url}"


def test_all_js_assets_served_with_valid_mime_and_headers(client: TestClient):
    js_files = sorted((STATIC_DIR / "js").rglob("*.js"))
    assert js_files, "Expected at least one JS file under static/js/"

    for js_file in js_files:
        url = _to_static_url(js_file)
        res = client.get(url)
        assert res.status_code == 200, f"Failed to serve {url}"
        assert "javascript" in res.headers.get("content-type", ""), f"Bad MIME for {url}"
        assert "no-cache" in res.headers.get("cache-control", ""), f"Missing no-cache for {url}"


def test_removed_legacy_assets_and_routes_return_404(client: TestClient):
    assert client.get("/static/styles/app.css").status_code == 404
    assert client.get("/static/js/shared/modals.js").status_code == 404
    assert client.get("/api/excel/template", headers={"X-PMO-Role": "admin"}).status_code == 404
