# REPLAY Studio: where the AI fits in the local clip workflow

**There is one editorial LLM in this workflow: Qwen.** It runs on your Mac and suggests which parts of a saved recording are worth clipping. Whisper is a separate speech-recognition model: it supplies the words and their timestamps. Neither model records the show, switches scenes, renders video, or publishes anything.

## Follow one recording

| Step | Who does the work | What comes out |
|---|---|---|
| 1. Capture | You record in Studio or upload a narrated video and save it to the local library. No model is involved. | A source video you can replay even if inference is unavailable. |
| 2. Request analysis | In **LOCAL MODEL MODE – Q private rehearsal**, choose the recording, select **Propose local model analysis**, and approve. Q checks the action and queues a background job. | An analysis job, not permission to publish. Q's local proposal is fixed logic, not a chat conversation. |
| 3. Transcribe | The media worker uses saved subtitles if available. Otherwise FFmpeg extracts audio and **Whisper base.en** recognizes English speech. | Timed transcript segments: what was said, with start and end times. |
| 4. Suggest and rank | The model adapter groups nearby transcript segments into candidate cuts. **Qwen2.5-1.5B-Instruct** receives their IDs, text, times and measured audiovisual signals—not the raw video. It selects candidate IDs and proposes a title, reason and editorial score for each. | Suggested moments. Code maps IDs back to source times, validates the results, sorts by score and removes heavy overlaps. A score of 85/100 is not an 85% chance of success or a prediction of views. |
| 5. Review and render | In **Automatic highlights**, preview the suggestions, correct titles and cut points, and select the clips you want. Choose the frame and subtitle settings, then **Render selected clips**. | FFmpeg cuts and encodes the MP4. **Background processing → Download result** retrieves it. No model decides whether to publish. |

You can also start analysis directly from **Clips & captions → Find highlights** on a saved library video. Both entry points use the media worker. There is no prompt box for custom ranking criteria in this local workflow.

## Where the models actually run

| Component | Location on this Mac | Role |
|---|---|---|
| Whisper | The [speech bridge](../scripts/local/whisper.mjs) on `127.0.0.1:8789` invokes `whisper-cli` with `.qa/local/models/whisper.bin`. | Audio in; timed English text out. |
| Qwen | REPLAY's [model adapter](../services/replay-model/server.py) on `127.0.0.1:8090` calls `llama-server` on `127.0.0.1:8791`. The weights are `.qa/local/models/qwen.gguf`. | Candidate descriptions in; editorial suggestions out. |
| Q and the media worker | The [Q control plane](../scripts/local/control-plane.ts) handles proposals and approvals. The [worker](../services/media-worker/worker.py) coordinates analysis and runs FFmpeg. | These components manage work; neither is the editorial LLM. |

The [local launcher](../scripts/local/start.mjs) starts these services. `npm run local:models` enables real inference without a cloud API key. `npm run local:fixtures` instead supplies synthetic transcripts and scores to test the plumbing. **Switching modes does not change old reviews.** Media and transcript processing for this test stays on the Mac; the model weights were downloaded separately. Sign-in is simulated, so this is not a production security setup.

## What the greenhouse test proved—and what it missed

The [saved test report](../.qa/local/model-report.json) records a **30.42-second** test video with locally synthesized narration. Whisper returned seven timed segments. Qwen selected **0:00–0:13.20** and scored it **85/100**. The automated test rendered a **13.25-second, 720 × 1280 captioned MP4 with audio**. That verifies real inference and a playable export, not human editorial approval.

The title illustrates why review matters: it mentions *early morning watering*, but that statement starts at **0:17.12**, after the suggested clip ends. In the [local review](http://127.0.0.1:5173/app/clips?media=18c46d73-1efa-4faf-b247-4f088ad80a1a&highlights=de22f272-f4c5-4c96-8326-689a69029292), preview the cut and try two edits:

- Keep the original range and retitle it **“The leaking pipe that fooled the soil sensor.”**
- For the watering takeaway, change the range to **0:13.20–0:22.08** and retitle it to match.

Only one suggestion survived in this run, so it did **not** test whether the model orders several good moments the way an editor would. For that test, record two or three distinct takeaways, write down your preferred cuts *before* running analysis, and compare the model's order, title accuracy, and start/end times with yours.

For startup commands, prerequisites, and the repeatable end-to-end test, see [Local development](./LOCAL-DEVELOPMENT.md).
