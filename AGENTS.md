<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Store tutorial metadata in `video_tutorials` and MP4/thumbnail files in private `tutorial-media` storage; authenticated storage policies and server-validated admin mutations keep unpublished content private.
- Keep member tutorials under the client-only authenticated layout and reuse the existing member/admin shells; signed playback URLs refresh independently of the automatically refreshed tutorial list.
- Convert MOV tutorial uploads in a lazily loaded single-thread browser worker to H.264/AAC MP4 before private storage; this supports iPhone codecs without native server binaries and keeps existing playback paths compatible.
- Tutorial files upload via resumable TUS (6 MB chunks, stable per-file paths, upsert) and MOVs over 150 MB skip in-browser conversion; single-request uploads and large wasm conversions failed or crashed phones on big videos.
