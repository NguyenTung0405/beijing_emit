# Bàn giao lớp trình bày `/story` — quy ước không sửa chéo

Trang báo cáo ba chương nằm ngoài lõi khoa học và ngoài bản mô phỏng kỹ thuật.
Tài liệu này chốt phần nào thuộc bên nào để hai phiên làm việc không ghi đè nhau.

## Dán vào phiên Codex (5 dòng)

```text
ĐỪNG SỬA 5 ĐIỂM SAU — chúng thuộc lớp trình bày /story:
1. server.py: khoá '/story' và '/story.html' trong dict `files`
2. server.py: nhánh `elif path.startswith('/story/')` (phục vụ web/story/*, có chặn ../)
3. launch.py: hằng ASSETS (5 tên story/*) và các dòng mở `url + '/story'`
4. web/index.html: thẻ <a class="story-link" href="/story"> trong header
5. README bước 3 + CHANGELOG mục 0.1.4-story
Cần đổi mấy chỗ này thì báo trước. Kiểm tra: python -m unittest beijing_emit.tests.test_story_page
```

## Phân chia tệp

| Bên | Tệp |
|---|---|
| Codex | `web/app.js`, `web/controls.js`, `web/academy.js`, `web/simulation-view.js`, `web/styles.css`, `web/problem.js`, `web/playback.js`, phần còn lại của `web/index.html` và `server.py` |
| Story | `web/story.html`, `web/story/*`, `tests/test_story_page.py`, `tests/story_harness.mjs`, `docs/STORY_3CHUONG.md`, `docs/STORY_BAN_GIAO.md` |
| Dùng chung, chỉ chèn | `server.py`, `launch.py`, `web/index.html`, `README.md`, `docs/CHANGELOG.md` — 5 điểm ở trên, không sửa phần khác |
| Bất biến | `model.py`, `solver.py`, `verifier.py`, `scenarios.py` |

## Giao kèo dữ liệu (một chiều)

Story **chỉ đọc** `POST /api/run`. Không thêm endpoint, không tính lại chỉ tiêu trong JS.
Các trường đang dùng:

- `results[].name`, `.status`, `.quotas`, `.flights[]`, `.periods[]`, `.metrics{...}`
- `results[0].trace[]` với `phase` 1/2/3 (`allocations`, `corridors[].feasible_candidates`, `chosen_path`, `stats`)
- `verification.methods[]` (`status`, `checks`), `verification.global` (`best`, `gap`, `matrices`, `status`)
- `teaching.comparison`, `run.input_sha256`, `run.elapsed_seconds`, `app_version`

Codex đổi tên/xoá một trường trong danh sách này thì trang báo cáo vỡ dù test cũ vẫn xanh.
`tests/test_story_page.py::test_page_renders_against_live_backend` chạy cả trang với HTTP thật
nên sẽ bắt được lỗi đó.

## Điểm chèn — nội dung chính xác

`server.py`, trong `do_GET`:

```python
        files={'/':'index.html','/index.html':'index.html','/lab':'index.html','/story':'story.html','/story.html':'story.html',
               ... các asset khác ...}
        ...
        p=None
        if path in files: p=WEB/files[path]
        elif path.startswith('/story/'):
            candidate=(WEB/path.lstrip('/')).resolve()
            if WEB in candidate.parents and candidate.is_file(): p=candidate
        if p is None: return self.respond(404,{'error':'Không tìm thấy.'})
```

`launch.py`:

```python
ASSETS = ('index.html', 'app.js', 'problem.js', 'styles.css', 'academy.js', 'controls.js', 'playback.js', 'simulation-view.js',
          'story.html', 'story/story.css', 'story/main.js', 'story/copy.js', 'story/charts.js')
# current_server(): so byte theo ASSETS
# open_when_ready() và nhánh "existing": webbrowser.open(url + '/story')
```

`web/index.html`, trong `<header>`:

```html
<a class="story-link" href="/story" title="Mở bản báo cáo ba chương dành cho hội đồng">Ba chương ↗</a>
```

## Kiểm tra sau mỗi lần hai bên cùng sửa

```powershell
cd code
python -m unittest beijing_emit.tests.test_story_page -v
python -m unittest discover -s beijing_emit/tests -t .
```

Nếu 5 điểm chèn bị ghi đè, nhóm `StoryStructureTests` và `StoryHttpTests` sẽ đỏ với thông điệp
chỉ đúng tệp — không cần đọc diff.

## Bản dự phòng

`code/BAN_LUU/story-ui-2026-10-19.zip` chứa toàn bộ phần story (tệp mới + tài liệu này).
Dùng khi cần dựng lại lớp trình bày trên một bản code khác mà không lấy gì từ cây đang chạy.
