import json, io, sys

r = json.load(open(sys.argv[1], encoding='utf-8'))
body = r['body']
body = body.replace('## OpenCap 1.16.0 —', '## OpenCap 1.17.0 —', 1)
body = body.replace('OpenCap-Setup-1.16.0.exe', 'OpenCap-Setup-1.17.0.exe').replace('OpenCap-Portable-1.16.0.exe', 'OpenCap-Portable-1.17.0.exe')

# Drop the previous "New in ..." block, then add the new one.
start = body.find('### New in 1.16.0\n')
if start != -1:
    end = body.find('### Capture\n', start)
    body = body[:start] + body[end:]

new_section = '''### New in 1.17.0
- **Coloured frame around the recorded area** — a border marks exactly what is being filmed: violet before recording (with the size in pixels), red while recording, amber when paused. It lets clicks pass through and is **not captured in the video**; the control bar is hidden from the capture too.
- **Video in a fixed region** — a new capture style: a frame of fixed size (configured in Settings) that you move and click to record. Card **Video (fixed region)** on the home window, tray menu entry and a new assignable shortcut (`Ctrl + Alt + Shift + V` by default). The same coloured frame then marks the area before and during recording.

'''
anchor = '### Capture\n'
assert anchor in body
body = body.replace(anchor, new_section + anchor, 1)

video_anchor = '- A notification confirms the save; click it to show the file in Explorer.'
assert video_anchor in body
body = body.replace(video_anchor, '- **Video in a fixed region**: a frame of fixed size that you move, then click to start.\n- **Coloured frame** around the recorded area (violet before, red while recording, amber when paused), excluded from the capture along with the control bar.\n' + video_anchor, 1)

body = body.replace('**12 assignable global shortcuts**', '**13 assignable global shortcuts**')
body = body.replace('Video `Ctrl+Alt+V` ·', 'Video `Ctrl+Alt+V` · Video (fixed region) `Ctrl+Alt+Shift+V` ·')

payload = {'tag_name': 'v1.17.0', 'target_commitish': 'main', 'name': 'OpenCap 1.17.0', 'body': body, 'draft': False, 'prerelease': False}
io.open(sys.argv[2], 'w', encoding='utf-8', newline='\n').write(json.dumps(payload))
print('payload ok, body chars', len(body))
print(body[:1900])
