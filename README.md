# Bakbak (बकबक)

Point your phone at anything at home. It grows a face and roasts you in Hindi.

**Try it:** https://bakbak-3ab.pages.dev

## Features
- Tap an object in the camera view, or choose a photo
- A Hindi name, personality and roast based on what's in the picture
- Answer back by typing or speaking
- Fights: pick a second object, watch them argue in split screen, then choose who is right
- Moods that change by sentence, comic sound effects, and arms and legs in the object's own colour
- Hindi speech made on the device, with a lip-synced cartoon face
- Vertical videos with sound, ready to share
- Installs to the home screen; visitors don't need an account or key

## Set up
1. `npm install`
2. Put a [Gemini API key](https://aistudio.google.com/apikey) in a file called `.dev.vars`: `GEMINI_API_KEY=your-key`
3. `npm run dev`

Never commit `.dev.vars`. It is ignored by git.

## Put it online (Cloudflare Pages)
1. `npx wrangler pages project create bakbak --production-branch main`
2. `npx wrangler pages secret bulk .dev.vars --project-name bakbak`
3. `npm run deploy`

After changing the key, repeat steps 2 and 3.

## How it works
- `functions/api/talk.js` and `server/brain.js` hold the key, build the prompts and limit each visitor to about 12 requests a minute.
- `src/voice-worker.js` turns Hindi text into phonemes with eSpeak NG, then into speech with the Piper voice "Rohan" through ONNX Runtime. The voice is downloaded once (about 63 MB) and cached.
- `src/scene.js` and `src/face.js` draw the characters, and `src/clip.js` records the same drawing and sound as a video.
- `src/sounds.js` synthesises the sound effects.

## Licences
eSpeak NG is GPL-3.0, so this project is GPL-3.0-or-later. The voice comes from [rhasspy/piper-voices](https://huggingface.co/rhasspy/piper-voices); check the IIT Madras Indic TTS terms before commercial use.

Demo photos: chappal by [Bermi Ferrer](https://commons.wikimedia.org/wiki/File:Blanes_Lolailo_Flip-Flop.jpg), cropped, [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/). Clock by [Batholith](https://commons.wikimedia.org/wiki/File:Alarm_Clocks_20101105.jpg) and broom by [Yoshibay](https://commons.wikimedia.org/wiki/File:20140418_broom2.jpg), public domain.
