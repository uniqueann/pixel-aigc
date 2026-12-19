# Free Canvas Guide

Free Canvas brings reference images, generated assets, and editing workflows together inside one spatial project. Model availability reflects live platform status, and credit quotes appear before every submit.

## Text-to-Image

1. Select **Text to Image**, enter your prompt, choose model, resolution, aspect ratio, and count (target aspect pixels display right beneath).
2. Confirm the estimated credit cost and click generate — placeholders track elapsed time while generating.
3. Move, zoom, compare, or download finished images on the canvas.

## Canvas Workspace & Generation Aspect Ratio

The canvas is a fixed 1280×720 spatial board where batch outputs, variations, and pasted duplicates sit side by side. Changing **Aspect Ratio** in the right sidebar controls only the output dimensions of the **next generation**, not the canvas size itself.

Generated results appear centered in your current viewport so you can arrange, align, and duplicate them freely.

## Empty Canvas Prompts

A blank canvas offers three starter prompt chips (for both image and video modes): click any chip to prefill the prompt box and customize from there, or skip them via **Add Image** or drag-and-drop from your computer.

## Derived Generation & Continuing Edits

Use **Add Image** to upload local images or import assets from **My Assets**. Select any canvas image to branch into **Variations**, **Image to Video**, or **Image Studio** tools after confirming the credit quote.

## Video Generation

Text-to-Video and Image-to-Video run on **Seedance 2.0 fast**, **MiniMax H3**, **HappyWan**, and **Kling 4.5 Preview** when enabled in the active deployment. Select model, duration, resolution, and audio options, verify the credit cost, and submit.

- **Seedance 2.0 fast**: 720p Text-to-Video and Image-to-Video (5s **50 credits** / 10s **100 credits**) with an optional audio toggle.
- **MiniMax H3**: 768p (5s **50 credits** / 10s **100 credits**) and 2K (5s **80 credits** / 10s **160 credits**) with native audio.
- **HappyWan**: 720p (5s **60 credits** / 10s **120 credits**) and 1080p (5s **120 credits** / 10s **240 credits**) with an optional audio toggle.
- **Kling 4.5 Preview**: 480p (5s **30 credits** / 10s **60 credits**) and 1080p (5s **120 credits** / 10s **240 credits**) with native audio.
- Image-to-Video uses your selected canvas image as the first frame and matches its ratio. Generated videos remain stored in **My Assets** for 30 days.

## Video Replication

**Video Replication** sits alongside **Text to Image** and **Text / Image to Video** as the third top tab inside Free Canvas, letting you recreate a reference clip's camera pacing with your own product:

1. **Choose a reference video and product image.** Upload a 2–15s MP4 (up to 50 MB) or choose **Use as Replication Reference** on a canvas video. Add one product image and any extra instructions. Uploaded reference videos are retained for 7 days.
2. **Choose a model and review the quote.** Seedance 2.0 Fast is the default. When enabled in your environment, you can also select HappyWan (requires a 24–60 fps reference video) or Kling 4.0 Flash (requires a 3–15s reference video, 700–4553 px per side, 23.9–60 fps). Seedance 2.0 Fast and HappyWan render 4–15s silent 720p MP4s, while Kling 4.0 Flash renders 4–15s 720p MP4s with native audio (fresh audio matched to the scene; original reference audio is not kept). All models support `9:16`, `16:9`, and `1:1`. The upfront quote depends on the selected model and the lengths of the reference and output clips.
3. **Canvas Return**: Completed clips appear directly on the canvas (retained for 30 days) with **Reuse Settings** for fast iteration.

## Canvas Shortcuts & Layer Tools

- Scroll to pan, hold `⌘/Ctrl` + scroll to zoom, or hold `Space` + drag to pan; `⇧0` resets zoom to 100%, `⇧1` fits the board. Touchscreens support pinch-zoom and single-finger pan.
- Drag image files from your computer straight onto the canvas; alignment guides assist placement without forced snapping.
- Hold `⇧` to multi-select, drag empty space for marquee selection, `⌘A` to select all, `Esc` to clear selection, and `⌥` + click to cycle through stacked overlapping layers.
- `⌘D` duplicates locally (zero credits); `⌘C` / `⌘V` copies and pastes at cursor position.
- Arrow keys nudge by 1 px (`⇧` + arrow nudges 10 px); `⌘]` / `⌘[` adjusts layer order (with `⇧` for bring-to-front / send-to-back), also accessible from the selection toolbar.
- Use **Layers** on the toolbar to list stacked items and recover occluded images; selecting a generated image also highlights its sibling batch outputs and parent source lineage.
- Use Undo / Redo to step through layout edits, and check the top bar save status / project menu before leaving.
